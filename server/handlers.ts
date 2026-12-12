/**
 * Begärandehanterare för auth och API-proxy.
 *
 * Skrivna mot Nodes IncomingMessage/ServerResponse, vilket är exakt vad både
 * Vercels funktioner och Vites dev-server lämnar över. Samma kod kör därför på
 * båda ställena – inloggningen kan inte bete sig olika lokalt och i drift.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  SESSION_COOKIE,
  clearedCookie,
  maxAgeFrom,
  readCookie,
  sessionCookie,
  type LoginResult,
} from './session.js'
import { callUpstream, parseJson, readConfig } from './upstream.js'

/** Prefixet klienten anropar för data. */
const CLIENT_PREFIX = '/api/v1'

/** Parametern rewriten i vercel.json lägger den ursprungliga sökvägen i. */
const PATH_PARAM = '__path'

/** Cookien får bara sättas med `Secure` när trafiken faktiskt är https. */
function isSecureRequest(req: IncomingMessage): boolean {
  if (process.env.VERCEL) return true
  const proto = req.headers['x-forwarded-proto']
  return typeof proto === 'string' && proto.split(',')[0].trim() === 'https'
}

function sendJson(res: ServerResponse, status: number, body: unknown, setCookie?: string): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  if (setCookie) res.setHeader('set-cookie', setCookie)
  res.end(JSON.stringify(body))
}

/**
 * Läser kroppen.
 *
 * Vercel tolkar JSON-kroppar åt en och lägger resultatet på `req.body`; då är
 * strömmen redan förbrukad och måste serialiseras tillbaka.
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

function config(res: ServerResponse) {
  const c = readConfig()
  if (!c) {
    sendJson(res, 500, {
      error: 'Proxyn är inte konfigurerad. Sätt SMART_HOME_API_URL i miljövariablerna.',
    })
    return null
  }
  return c
}

function upstreamFailed(res: ServerResponse, err: unknown): void {
  const message = err instanceof Error ? err.message : 'okänt fel'
  sendJson(res, 502, { error: `Nådde inte smart-home-API:t: ${message}` })
}

/* ------------------------------------------------------------- inloggning */

/**
 * Loggar in och lägger token i en httpOnly-cookie.
 *
 * Svaret till webbläsaren innehåller BARA användaren och utgångstiden –
 * aldrig själva token. Den finns efter det här bara i cookien, som
 * JavaScript inte kommer åt.
 */
export async function handleLogin(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Använd POST.' })

  const c = config(res)
  if (!c) return

  try {
    const upstream = await callUpstream(c, '/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: await readBody(req),
    })

    const payload = parseJson(upstream.body)

    if (upstream.status < 200 || upstream.status >= 300) {
      // Felet skickas vidare som det är, så "fel lösenord" går fram.
      return sendJson(res, upstream.status, payload ?? { error: 'Inloggningen misslyckades.' })
    }

    const result = (payload ?? {}) as LoginResult
    if (!result.token) {
      return sendJson(res, 502, { error: 'API:t svarade utan token.' })
    }

    const cookie = sessionCookie(result.token, {
      maxAgeSeconds: maxAgeFrom(result.expires_at),
      secure: isSecureRequest(req),
    })

    sendJson(res, 200, { user: result.user ?? null, expires_at: result.expires_at ?? null }, cookie)
  } catch (err) {
    upstreamFailed(res, err)
  }
}

/** Loggar ut hos API:t och slänger cookien, även om API:t inte svarar. */
export async function handleLogout(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Använd POST.' })

  const token = readCookie(req.headers.cookie, SESSION_COOKIE)
  const cleared = clearedCookie({ secure: isSecureRequest(req) })
  const c = readConfig()

  if (token && c) {
    try {
      await callUpstream(c, '/auth/logout', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
      })
    } catch {
      // Sessionen ska bort lokalt oavsett om API:t kunde nås.
    }
  }

  sendJson(res, 200, { ok: true }, cleared)
}

/** Vem den nuvarande sessionen tillhör. 401 när ingen session finns. */
export async function handleMe(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE)
  if (!token) return sendJson(res, 401, { error: 'Inte inloggad.' })

  const c = config(res)
  if (!c) return

  try {
    const upstream = await callUpstream(c, '/auth/me', {
      headers: { authorization: `Bearer ${token}` },
    })

    // Avvisat token: släng cookien så appen inte fastnar i ett dött läge.
    if (upstream.status === 401 || upstream.status === 403) {
      return sendJson(
        res,
        401,
        { error: 'Sessionen har gått ut.' },
        clearedCookie({ secure: isSecureRequest(req) }),
      )
    }

    sendJson(res, upstream.status, parseJson(upstream.body) ?? {})
  } catch (err) {
    upstreamFailed(res, err)
  }
}

/* ------------------------------------------------------------- dataproxy  */

/**
 * Normaliserar sökvägen och stoppar katalogtraversering.
 *
 * Utan det här skulle `?__path=../../nagot` bli
 * `https://host:8081/api/v1/../../nagot`, som fetch normaliserar till
 * `https://host:8081/nagot` – alltså utanför API-prefixet.
 */
function safeSuffix(raw: string): string | null {
  const parts = raw.split('/').filter(Boolean)

  for (const part of parts) {
    let decoded = part
    try {
      decoded = decodeURIComponent(part)
    } catch {
      return null
    }
    if (decoded === '.' || decoded === '..') return null
    if (decoded.includes('/') || decoded.includes('\\')) return null
  }

  return parts.length ? `/${parts.join('/')}` : ''
}

/** Headers som inte får skickas vidare: hopp-specifika eller satta av oss. */
const STRIP_REQUEST = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'proxy-authorization',
  'proxy-connection',
  'authorization', // sätts av proxyn från sessionen, aldrig av klienten
  'cookie', // sessionen stannar hos proxyn
  'content-length', // undici räknar om den
  'x-vercel-id',
  'x-vercel-deployment-url',
  'x-vercel-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-forwarded-for',
])

/**
 * Vidarebefordrar dataanrop med den INLOGGADE ANVÄNDARENS token.
 *
 * Den delade API-nyckeln används medvetet inte här. Gjorde den det hade varje
 * besökare av appen fått full åtkomst till uttagen utan att logga in – vilket
 * är precis vad inloggningen ska förhindra.
 */
export async function handleProxy(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE)
  if (!token) return sendJson(res, 401, { error: 'Inte inloggad.' })

  const c = config(res)
  if (!c) return

  // `req.url` är relativ, så URL() behöver en bas för att kunna parsa den.
  const incoming = new URL(req.url ?? '/', 'http://proxy.invalid')

  // Efter rewriten ligger sökvägen i query-parametern; utan rewrite
  // (dev-servern) läses den ur pathname i stället.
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

  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    if (STRIP_REQUEST.has(key.toLowerCase())) continue
    headers[key] = Array.isArray(value) ? value.join(', ') : value
  }
  headers.authorization = `Bearer ${token}`

  try {
    const upstream = await callUpstream(c, `${suffix}${incoming.search}`, {
      method: req.method ?? 'GET',
      headers,
      body: await readBody(req),
    })

    // Avvisat token: släng cookien så appen kan visa inloggningen igen.
    if (upstream.status === 401 || upstream.status === 403) {
      return sendJson(
        res,
        401,
        { error: 'Sessionen har gått ut.' },
        clearedCookie({ secure: isSecureRequest(req) }),
      )
    }

    res.statusCode = upstream.status
    for (const [key, value] of Object.entries(upstream.headers)) res.setHeader(key, value)
    // Uttagens läge ändras hela tiden; ett cachat svar skulle visa fel läge.
    res.setHeader('cache-control', 'no-store')

    if (upstream.status === 204 || upstream.status === 304) {
      res.end()
      return
    }

    res.end(upstream.body)
  } catch (err) {
    upstreamFailed(res, err)
  }
}
