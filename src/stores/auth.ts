/**
 * Inloggningsstatus.
 *
 * Appen har ALDRIG tillgång till själva token – den ligger i en httpOnly-cookie
 * som proxyn sätter. Det enda klienten vet är vem som är inloggad, och det
 * svaret kommer från `/api/auth/me`.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, http } from '@/api/client'

export interface SessionUser {
  name: string | null
  /** "user" för en inloggad person, "api_key" för en nyckel. */
  type: string | null
}

interface MeResponse {
  name?: unknown
  type?: unknown
}

function toUser(raw: unknown): SessionUser {
  const o = (raw ?? {}) as MeResponse
  return {
    name: typeof o.name === 'string' ? o.name : null,
    type: typeof o.type === 'string' ? o.type : null,
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<SessionUser | null>(null)
  /** Sant när sessionskollen föll på att servern inte svarade. */
  const serverDown = ref(false)
  /** Null tills vi vet – skiljer "inte kontrollerat än" från "utloggad". */
  const checked = ref(false)
  const busy = ref(false)
  const error = ref<string | null>(null)

  const isLoggedIn = computed(() => user.value !== null)

  /**
   * Frågar servern om sessionen gäller.
   *
   * Körs innan första vyn visas, så appen inte blinkar förbi ett inloggat
   * läge för att sedan kastas ut.
   */
  async function check(): Promise<boolean> {
    busy.value = true
    try {
      // Kort timeout: det här är ett litet anrop som blockerar HELA appen
      // tills det svarat – routerns guard väntar på det. Standardens 30 s
      // är till för enhetsfrågor över wifi och skulle ge en tom skärm så
      // länge om API:t hänger.
      user.value = toUser(
        await http.get<unknown>('/auth/me', undefined, { base: '/api', timeoutMs: 8000 }),
      )
      serverDown.value = false
      return true
    } catch (err) {
      // 401 är det normala svaret för en utloggad besökare, inte ett fel.
      const down = err instanceof ApiError && err.isServerDown
      serverDown.value = down
      if (!(err instanceof ApiError && err.isAuth)) {
        error.value = err instanceof Error ? err.message : 'Kunde inte nå servern.'
      }
      user.value = null
      return false
    } finally {
      checked.value = true
      busy.value = false
    }
  }

  async function login(email: string, password: string): Promise<boolean> {
    busy.value = true
    error.value = null
    try {
      await http.post('/auth/login', { email, password }, { base: '/api', timeoutMs: 15_000 })
      // Cookien är satt; hämta vem det blev.
      await check()
      return isLoggedIn.value
    } catch (err) {
      user.value = null
      serverDown.value = err instanceof ApiError && err.isServerDown
      error.value =
        err instanceof ApiError
          ? err.isAuth
            ? 'Fel e-post eller lösenord.'
            : err.message
          : 'Kunde inte logga in.'
      return false
    } finally {
      busy.value = false
    }
  }

  async function logout(): Promise<void> {
    busy.value = true
    try {
      await http.post('/auth/logout', undefined, { base: '/api' })
    } catch {
      // Sessionen ska bort i appen oavsett om servern svarade.
    } finally {
      user.value = null
      error.value = null
      busy.value = false
    }
  }

  /** Anropas när ett dataanrop svarar 401 – sessionen gäller inte längre. */
  function sessionExpired(): void {
    user.value = null
    checked.value = true
  }

  return {
    user,
    checked,
    busy,
    error,
    serverDown,
    isLoggedIn,
    check,
    login,
    logout,
    sessionExpired,
  }
})
