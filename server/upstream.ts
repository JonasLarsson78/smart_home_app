/**
 * Anrop mot smart-home-API:t från serversidan.
 *
 * Delas av Vercel-funktionerna och Vites dev-server så att certifikat- och
 * timeout-hanteringen bara finns på ett ställe.
 */

import { Agent, fetch as undiciFetch, type Dispatcher } from 'undici'

export interface UpstreamConfig {
  /** Base-URL inklusive /api/v1. */
  url: string
  /** Sant när API:t har ett självsignerat certifikat. */
  insecureTls: boolean
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): UpstreamConfig | null {
  const url = env.SMART_HOME_API_URL
  if (!url) return null
  return { url: url.replace(/\/$/, ''), insecureTls: env.SMART_HOME_API_INSECURE_TLS === '1' }
}

/**
 * Agenten återanvänds mellan anrop – Fluid Compute håller instansen vid liv,
 * så anslutningar och TLS-handskakningar slipper göras om varje gång.
 *
 * Verifieringen stängs av via en egen agent, inte globalt med
 * NODE_TLS_REJECT_UNAUTHORIZED som hade gällt varenda utgående anrop.
 */
let cachedAgent: Dispatcher | undefined

export function dispatcherFor(config: UpstreamConfig): Dispatcher | undefined {
  if (!config.insecureTls) return undefined
  cachedAgent ??= new Agent({ connect: { rejectUnauthorized: false } })
  return cachedAgent
}

export interface UpstreamResponse {
  status: number
  headers: Record<string, string>
  body: Buffer
}

/** Hopp-specifika headers som inte ska kopieras vidare till klienten. */
const STRIP_RESPONSE = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding', // undici har redan packat upp kroppen
  'content-length',
  'set-cookie', // sessionen ägs av proxyn, inte av uppströmsservern
])

export async function callUpstream(
  config: UpstreamConfig,
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: Buffer },
): Promise<UpstreamResponse> {
  const res = await undiciFetch(`${config.url}${path}`, {
    method: init.method ?? 'GET',
    headers: init.headers,
    body: init.body,
    dispatcher: dispatcherFor(config),
    redirect: 'manual',
  })

  const headers: Record<string, string> = {}
  res.headers.forEach((value, key) => {
    if (!STRIP_RESPONSE.has(key.toLowerCase())) headers[key] = value
  })

  return {
    status: res.status,
    headers,
    body: Buffer.from(await res.arrayBuffer()),
  }
}

/** Tolkar ett JSON-svar, eller `null` när kroppen inte är JSON. */
export function parseJson(body: Buffer): unknown {
  const text = body.toString('utf8')
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}
