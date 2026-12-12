/**
 * Sessionshantering, delad mellan Vercel-funktionerna och Vites dev-server.
 *
 * Användarens token från `/auth/login` lagras i en httpOnly-cookie som sätts
 * server-side. Webbläsarens JavaScript kommer aldrig åt den, så ett skript som
 * tar sig in på sidan kan inte läsa ut den och styra uttagen utifrån.
 * Alternativet – token i localStorage – hade varit läsbart för vilket skript
 * som helst på sidan.
 */

export const SESSION_COOKIE = 'sh_session'

/** Samma kontrakt som API:t: inloggning svarar med token och utgångstid. */
export interface LoginResult {
  token: string
  expires_at?: string
  user?: unknown
}

/** Plockar ut en cookie ur rå `Cookie`-header. */
export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null

  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq).trim() !== name) continue

    try {
      return decodeURIComponent(part.slice(eq + 1).trim())
    } catch {
      return null // trasig kodning är lika med ingen session
    }
  }
  return null
}

/**
 * Bygger `Set-Cookie` för sessionen.
 *
 * - `HttpOnly` håller den utom räckhåll för JavaScript.
 * - `Secure` gör att den bara skickas över HTTPS. Utelämnas lokalt, där
 *   dev-servern kör över http och webbläsaren annars skulle slänga den.
 * - `SameSite=Strict` gör att den inte följer med förfrågningar som startar
 *   på en annan sajt, vilket stänger CSRF: en främmande sida kan inte få din
 *   webbläsare att släcka lamporna.
 * - `Path=/` så att både appen och /api delar session.
 */
export function sessionCookie(
  token: string,
  { maxAgeSeconds, secure }: { maxAgeSeconds: number; secure: boolean },
): string {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

/** Nollställd cookie som får webbläsaren att slänga sessionen direkt. */
export function clearedCookie({ secure }: { secure: boolean }): string {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0']
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

/** Sekunder kvar till `expires_at`, med rimliga gränser. */
export function maxAgeFrom(expiresAt: string | undefined, fallbackSeconds = 12 * 3600): number {
  if (!expiresAt) return fallbackSeconds

  const ms = new Date(expiresAt).getTime() - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return fallbackSeconds

  // Taket hindrar en orimlig utgångstid från att ge en evig cookie.
  return Math.min(Math.floor(ms / 1000), 30 * 24 * 3600)
}
