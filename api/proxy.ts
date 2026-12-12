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
 * Node.js-runtime (standard på Fluid Compute) behövs för den egna TLS-agenten.
 *
 * ROUTING: zero-config-katalogen /api stöder INTE catch-all i filnamnet.
 * `api/[...path].ts` tolkades som ett enda segment bokstavligen döpt
 * "...path", så /api/v1/plugs gav 404. Därför pekar en rewrite i vercel.json
 * hit och skickar med den ursprungliga sökvägen i `__path`.
 */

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
const agent = INSECURE_TLS
  ? new Agent({ connect: { rejectUnauthorized: false } })
  : undefined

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
  'cookie', // API:t använder bearer-token, så cookies har inget att göra där
  'content-length', // undici räknar om den
])

const STRIP_RESPONSE = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding', // undici har redan packat upp kroppen
  'content-length',
])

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

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export default async function handler(request: Request): Promise<Response> {
  if (!API_URL || !API_TOKEN) {
    // Tydligt konfigurationsfel istället för ett förvirrande 401 från API:t.
    return json(500, {
      error:
        'Proxyn är inte konfigurerad. Sätt SMART_HOME_API_URL och SMART_HOME_API_TOKEN i Vercels miljövariabler.',
    })
  }

  // `request.url` är RELATIV på Vercels Node-runtime ("/api/v1/plugs?x=1"),
  // till skillnad från i webbläsaren. Utan bas kastar URL() "Invalid URL".
  const incoming = new URL(request.url, 'http://proxy.invalid')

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

  if (rawSuffix === null) return json(404, { error: 'Okänd sökväg.' })

  const suffix = safeSuffix(rawSuffix)
  if (suffix === null) return json(400, { error: 'Ogiltig sökväg.' })

  // API_URL innehåller redan /api/v1, så bara resten av sökvägen läggs på.
  const target = `${API_URL.replace(/\/$/, '')}${suffix}${incoming.search}`

  // Vanliga objekt, inte Headers-instanser: undicis fetch-typer och DOM:s
  // Headers/ReadableStream är inte utbytbara, och svaren här är små
  // JSON-dokument som inte vinner något på att strömmas.
  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST.has(key.toLowerCase())) headers[key] = value
  })
  headers.authorization = `Bearer ${API_TOKEN}`

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'

  try {
    const upstream = await undiciFetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      dispatcher: agent,
      redirect: 'manual',
    })

    const out: Record<string, string> = {}
    upstream.headers.forEach((value, key) => {
      if (!STRIP_RESPONSE.has(key.toLowerCase())) out[key] = value
    })
    // Uttagens läge ändras hela tiden; ett cachat svar skulle visa fel läge.
    out['cache-control'] = 'no-store'

    const body = await upstream.arrayBuffer()

    // 204/304 får inte ha någon kropp.
    const empty = upstream.status === 204 || upstream.status === 304
    return new Response(empty ? null : body, { status: upstream.status, headers: out })
  } catch (err) {
    // Hemservern kan ligga bakom en hemmarouter som inte alltid är nåbar.
    const message = err instanceof Error ? err.message : 'okänt fel'
    return json(502, { error: `Nådde inte smart-home-API:t: ${message}` })
  }
}
