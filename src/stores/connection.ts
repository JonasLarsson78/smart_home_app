/**
 * Om servern går att nå.
 *
 * Matas av `setConnectionHandler` i api/client.ts, som rapporterar varje
 * anrops utfall. Bara fel som betyder att SERVERN är sjuk räknas – nätverks-
 * fel, timeout, 502/504 och 500/503 – inte 400/404/409, där servern mår bra
 * och svarar om just den förfrågan.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ApiError } from '@/api/client'

export const useConnectionStore = defineStore('connection', () => {
  /** `null` tills första anropet gett besked. */
  const reachable = ref<boolean | null>(null)
  const lastError = ref<string | null>(null)
  const lastOkAt = ref<Date | null>(null)
  const lastFailAt = ref<Date | null>(null)

  const down = computed(() => reachable.value === false)

  /**
   * Skiljer "API:t svarar inte alls" från "API:t svarar men kan inte jobba".
   *
   * Det senare är nästan alltid databasen. Felmeddelandet kommer från API:t
   * och visas ordagrant, eftersom det säger mer än något vi kan gissa.
   */
  const kind = computed<'network' | 'server' | null>(() => {
    if (!down.value) return null
    return lastStatus.value === 0 ? 'network' : 'server'
  })

  const lastStatus = ref(0)

  function report(error: ApiError | null) {
    if (error) {
      reachable.value = false
      lastError.value = error.message
      lastStatus.value = error.status
      lastFailAt.value = new Date()
      return
    }

    reachable.value = true
    lastError.value = null
    lastOkAt.value = new Date()
  }

  return { reachable, down, kind, lastError, lastStatus, lastOkAt, lastFailAt, report }
})
