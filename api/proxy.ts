/**
 * Produktionsproxy: /api/v1/* -> ditt smart-home-API.
 *
 * Gör exakt samma sak som Vites dev-proxy i vite.config.ts, så klientkoden är
 * identisk lokalt och på Vercel:
 *
 *  1. Lägger på `Authorization: Bearer <token>` server-side. Token ligger i en
 *     Vercel-miljövariabel och når aldrig webbläsaren.
 *  2. Accepterar API:ts självsignerade certifikat (CN=localhost), vilket en
 *     webbläsare aldrig skulle göra. Verifieringen stängs av per förfrågan via
 *     en egen undici-Agent – inte globalt med NODE_TLS_REJECT_UNAUTHORIZED,
 *     som skulle gälla varenda utgående anrop i funktionen.
 *
 * SIGNATUR: Vercel anropar `/api`-filer i ett icke-ramverksprojekt med Nodes
 * `IncomingMessage`/`ServerResponse`, inte med Web-API:ts `Request`/`Response`.
 * Ett `Request` har `headers.forEach`; det här objektet har `headers` som ett
 * vanligt objekt, och `url` som en RELATIV sträng ("/api/v1/plugs?x=1").
 *
 * ROUTING: zero-config-katalogen `/api` stöder inte catch-all i filnamnet.
 * `api/[...path].ts` tolkades som ETT segment bokstavligen döpt "...path", så
 * /api/v1/plugs gav 404. Därför pekar en rewrite i vercel.json hit och skickar
 * med den ursprungliga sökvägen i `__path`.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import { Agent, fetch as undiciFetch } from 'undici'

const API_URL = process.env.SMART_HOME_API_URL ?? ''
const API_TOKEN = process.env.SMART_HOME_API_TOKEN ?? ''
const INSECURE_TLS = process.env.SMART_HOME_API_INSECURE_TLS === '1'

/** Prefixet klienten anropar; allt efter det skickas vidare som det är. */
const CLIENT_PREFIX = '/api/v1'

/** Parametern rewriten i vercel.json lägger den ursprungliga sökvägen i. */
const PATH_PARAM = '__path'

/**
 * Agenten återanvänds mellan anrop – Fluid Compute håller instansen vid liv,
 * så anslutningar och TLS-handskakningar slipper göras om varje gång.
 */
const agent = INSECURE_TLS ? new Agent({ connect: { rejectUnauthorized: false } }) : undefined

/** Headers som inte får skickas vidare: hopp-specifika eller satta av oss. */
const STRIP_REQUEST = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'proxy-authorization',
  'proxy-connection',
  'authorization', // sätts av proxyn, aldrig av klienten
  'cookie', // API:t använder bearer-token, så cookies har inget där att göra
  'content-length', // undici räknar om den
  // Vercels egna vidarebefordringsheaders hör inte hemma hos uppströmsservern.
  'x-vercel-id',
  'x-vercel-deployment-url',
  'x-vercel-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-forwarded-for',
])

const STRIP_RESPONSE = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding', // undici har redan packat upp kroppen
  'content-length',
])

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * Normaliserar sökvägen och stoppar katalogtraversering.
 *
 * Utan det här skulle `?__path=../../nagot` bli
 * `https://host:8081/api/v1/../../nagot`, som fetch normaliserar till
 * `https://host:8081/nagot` – alltså utanför API-prefixet, med vår token
 * påklistrad. Endpointen är publik, så det måste stängas.
 */
function safeSuffix(raw: string): string | null {
  const parts = raw.split('/').filter(Boolean)

  for (const part of parts) {
    let decoded = part
    try {
      decoded = decodeURIComponent(part)
    } catch {
      return null // trasig procentkodning
    }
    if (decoded === '.' || decoded === '..') return null
    if (decoded.includes('/') || decoded.includes('\\')) return null
  }

  return parts.length ? `/${parts.join('/')}` : ''
}

/**
 * Läser kroppen.
 *
 * Vercel tolkar JSON-kroppar åt en och lägger resultatet på `req.body`; då är
 * strömmen redan förbrukad och måste serialiseras tillbaka. Är den inte tolkad
 * läses strömmen som den är.
 */
async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined

  const parsed = (req as IncomingMessage & { body?: unknown }).body
  if (parsed !== undefined && parsed !== null) {
    if (Buffer.isBuffer(parsed)) return parsed
    if (typeof parsed === 'string') return Buffer.from(parsed)
    return Buffer.from(JSON.stringify(parsed))
  }

  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return chunks.length ? Buffer.concat(chunks) : undefined
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!API_URL || !API_TOKEN) {
    // Tydligt konfigurationsfel i stället för ett förvirrande 401 från API:t.
    return sendJson(res, 500, {
      error:
        'Proxyn är inte konfigurerad. Sätt SMART_HOME_API_URL och SMART_HOME_API_TOKEN i Vercels miljövariabler.',
    })
  }

  // `req.url` är relativ, så URL() behöver en bas för att kunna parsa den.
  const incoming = new URL(req.url ?? '/', 'http://proxy.invalid')

  // Efter rewriten ligger den riktiga sökvägen i query-parametern; utan
  // rewrite (t.ex. vid lokal körning) läses den ur pathname i stället.
  const fromQuery = incoming.searchParams.get(PATH_PARAM)
  incoming.searchParams.delete(PATH_PARAM)

  const rawSuffix =
    fromQuery !== null
      ? fromQuery
      : incoming.pathname.startsWith(CLIENT_PREFIX)
        ? incoming.pathname.slice(CLIENT_PREFIX.length)
        : null

  if (rawSuffix === null) return sendJson(res, 404, { error: 'Okänd sökväg.' })

  const suffix = safeSuffix(rawSuffix)
  if (suffix === null) return sendJson(res, 400, { error: 'Ogiltig sökväg.' })

  // API_URL innehåller redan /api/v1, så bara resten av sökvägen läggs på.
  const target = `${API_URL.replace(/\/$/, '')}${suffix}${incoming.search}`

  // Vanliga objekt, inte Headers: undicis fetch-typer och Nodes egna är inte
  // utbytbara, och svaren här är små JSON-dokument som inget vinner på att
  // strömmas.
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    if (STRIP_REQUEST.has(key.toLowerCase())) continue
    headers[key] = Array.isArray(value) ? value.join(', ') : value
  }
  headers.authorization = `Bearer ${API_TOKEN}`

  try {
    const upstream = await undiciFetch(target, {
      method: req.method ?? 'GET',
      headers,
      body: await readBody(req),
      dispatcher: agent,
      redirect: 'manual',
    })

    res.statusCode = upstream.status
    upstream.headers.forEach((value, key) => {
      if (!STRIP_RESPONSE.has(key.toLowerCase())) res.setHeader(key, value)
    })
    // Uttagens läge ändras hela tiden; ett cachat svar skulle visa fel läge.
    res.setHeader('cache-control', 'no-store')

    // 204/304 får inte ha någon kropp.
    if (upstream.status === 204 || upstream.status === 304) {
      res.end()
      return
    }

    res.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (err) {
    // Hemservern kan ligga bakom en router som inte alltid är nåbar.
    const message = err instanceof Error ? err.message : 'okänt fel'
    sendJson(res, 502, { error: `Nådde inte smart-home-API:t: ${message}` })
  }
}
