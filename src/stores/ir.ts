/**
 * IR-apparater.
 *
 * Medvetet utan på/av-läge: IR skickar bara signaler, så API:t vet aldrig om
 * TV:n faktiskt är på. Storen håller bara apparaterna och vad som är på väg
 * att skickas.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, api } from '@/api'
import type { IrDevice } from '@/api'
import { useToastStore } from './toasts'

export const useIrStore = defineStore('ir', () => {
  const toasts = useToastStore()

  const items = ref<IrDevice[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const loaded = ref(false)

  /** Nycklar som har ett kommando på väg, t.ex. "1:menu". */
  const sending = ref<Set<string>>(new Set())

  const byId = computed(() => new Map(items.value.map((d) => [d.id, d])))
  const isSending = (key: string) => sending.value.has(key)

  /** Sant medan någon knapp på apparaten är på väg. */
  const isBusy = (id: number) => {
    for (const key of sending.value) if (key.startsWith(`${id}:`)) return true
    return false
  }

  function setSending(key: string, on: boolean) {
    const next = new Set(sending.value)
    on ? next.add(key) : next.delete(key)
    sending.value = next
  }

  function message(err: unknown, fallback: string): string {
    if (err instanceof ApiError) {
      // 503 = Tuya inte konfigurerat, 502 = Tuya svarade inte.
      if (err.status === 503) return 'IR-dosan är inte konfigurerad i API:t.'
      if (err.status === 502) return `Tuya svarade inte: ${err.message}`
      return err.message
    }
    return err instanceof Error ? err.message : fallback
  }

  async function load(silent = false) {
    if (!silent) loading.value = true
    try {
      items.value = await api.ir.list()
      error.value = null
      loaded.value = true
    } catch (err) {
      error.value = message(err, 'Kunde inte hämta IR-apparater.')
      if (!silent) toasts.error(error.value)
    } finally {
      loading.value = false
    }
  }

  /**
   * Kör ett IR-kommando och håller knappen upptagen tills den svarat.
   *
   * Ingen optimistisk uppdatering: det finns inget läge att uppdatera, och
   * ett misslyckat kommando ska synas direkt.
   */
  async function send(id: number, key: string, run: () => Promise<unknown>): Promise<boolean> {
    const busyKey = `${id}:${key}`
    if (isSending(busyKey)) return false

    setSending(busyKey, true)
    try {
      await run()
      return true
    } catch (err) {
      toasts.error(message(err, 'Kommandot gick inte fram.'))
      return false
    } finally {
      setSending(busyKey, false)
    }
  }

  const pressKey = (id: number, key: string) => send(id, key, () => api.ir.key(id, key))

  const power = (id: number, action: 'on' | 'off') =>
    send(id, `power-${action}`, () => api.ir.power(id, action))

  const volume = (id: number, value: number) =>
    send(id, `vol${value > 0 ? '+' : '-'}`, () => api.ir.volume(id, value))

  const direction = (id: number, value: 'up' | 'down' | 'left' | 'right') =>
    send(id, `dir-${value}`, () => api.ir.direction(id, value))

  async function rename(id: number, name: string) {
    const fresh = await api.ir.rename(id, name)
    items.value = items.value.map((d) => (d.id === id ? fresh : d))
    return fresh
  }

  return {
    items,
    loading,
    error,
    loaded,
    byId,
    isSending,
    isBusy,
    load,
    pressKey,
    power,
    volume,
    direction,
    rename,
  }
})
