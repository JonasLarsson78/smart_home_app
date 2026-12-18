/**
 * HTTP-klient mot proxyn på egen origin.
 *
 * Klienten pratar ALDRIG direkt med https://…:8081. Den anropar `/api/v1/*`
 * som vidarebefordras av Vites dev-proxy lokalt och av `api/[...path].ts` på
 * Vercel. Det är proxyn som äger bearer-token och hanterar det självsignerade
 * certifikatet, så inget av det finns i klientbundlen.
 */

const BASE = '/api/v1'

/** Statusfrågor går ut till riktiga uttag över wifi och kan vara tröga. */
const DEFAULT_TIMEOUT_MS = 30_000

export class ApiError extends Error {
  // Explicita fält istället för parameteregenskaper: `erasableSyntaxOnly`
  // tillåter bara TS-syntax som kan strippas utan att ändra körbar kod.
  readonly status: number
  readonly body?: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }

  /** Token saknas eller avvisades av API:t – inget användaren kan klicka bort. */
  get isAuth(): boolean {
    return this.status === 401 || this.status === 403
  }

  get isNotFound(): boolean {
    return this.status === 404
  }

  /**
   * Servern gick inte att nå, eller kunde inte svara.
   *
   * Täcker nätverksfel och timeout (status 0), proxy som inte nådde fram
   * (502/504) och API:t som svarar men inte kan utföra något – typiskt när
   * databasen ligger nere (500/503).
   *
   * Skiljer sig från 400/401/404/409, där servern mår bra och svaret är ett
   * besked om just den förfrågan.
   */
  get isServerDown(): boolean {
    return this.status === 0 || this.status >= 500
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  signal?: AbortSignal
  timeoutMs?: number
  /** Annat prefix än /api/v1, t.ex. '/api' för auth-endpointerna. */
  base?: string
}

/**
 * Anropas när servern svarar 401.
 *
 * Klienten känner inte till auth-storen – den skulle ge ett cirkulärt
 * beroende – så vyn registrerar i stället en callback vid uppstart.
 */
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  onUnauthorized = fn
}

/**
 * Rapporterar varje anrops utfall, så appen kan visa ett ihållande besked
 * när servern inte går att nå.
 *
 * `null` som fel betyder att anropet gick igenom. Fel som bara gäller den
 * enskilda förfrågan (400, 404, 409) rapporteras inte – servern mår bra då.
 */
let onConnection: ((error: ApiError | null) => void) | null = null

export function setConnectionHandler(fn: ((error: ApiError | null) => void) | null): void {
  onConnection = fn
}

function report(error: ApiError | null): void {
  if (!error || error.isServerDown) onConnection?.(error)
}

function buildUrl(path: string, query?: Query, base = BASE): string {
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url

  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

/** Plockar ut ett läsbart felmeddelande ur API:ts `{"error":"..."}`-form. */
function messageFrom(body: unknown, status: number, statusText: string): string {
  if (typeof body === 'string' && body.trim()) return body.trim()
  if (body && typeof body === 'object') {
    const o = body as Record<string, unknown>
    for (const key of ['error', 'message', 'detail', 'reason']) {
      const v = o[key]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
  }
  return statusText || `HTTP ${status}`
}

export async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal, timeoutMs = DEFAULT_TIMEOUT_MS, base } = options

  // Kombinerar anroparens signal med en timeout, så en hängande förfrågan
  // inte låser vyn för alltid.
  const timeout = AbortSignal.timeout(timeoutMs)
  const abort = signal ? AbortSignal.any([signal, timeout]) : timeout

  let res: Response
  try {
    res = await fetch(buildUrl(path, query, base), {
      method,
      signal: abort,
      // Sessionscookien måste följa med; same-origin är redan standard men
      // står här uttryckligen eftersom hela auth-modellen hänger på den.
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (err) {
    if (signal?.aborted) throw err // anroparen avbröt medvetet
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    const failure = new ApiError(
      0,
      timedOut
        ? `Tog för lång tid (över ${Math.round(timeoutMs / 1000)} s). Svarar servern?`
        : 'Kunde inte nå servern. Kontrollera nätverket.',
    )
    report(failure)
    throw failure
  }

  const text = await res.text()
  let parsed: unknown = text
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      /* behåll råtexten – felmeddelandet blir ändå läsbart */
    }
  }

  if (!res.ok) {
    // En utgången session ska slå igenom i hela appen, inte bara i den vy
    // som råkade göra anropet.
    if (res.status === 401) onUnauthorized?.()
    const failure = new ApiError(res.status, messageFrom(parsed, res.status, res.statusText), parsed)
    report(failure)
    throw failure
  }

  report(null)
  return parsed as T
}

export const http = {
  get: <T>(path: string, query?: Query, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'GET', query }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  del: <T>(path: string, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'DELETE' }),
}
