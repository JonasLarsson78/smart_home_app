/**
 * Govee-lampor.
 *
 * POLLA INTE oftare än var tionde sekund. Govee tillåter ungefär 10 000 anrop
 * per dygn och API:t cachar läget i 10 sekunder ändå, så tätare hämtning ger
 * inget nytt men bränner kvoten. `load()` vägrar därför köra oftare än så.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, api } from '@/api'
import type { Light, LightSet, PowerAction } from '@/api'
import { useToastStore } from './toasts'

/** Golvet mellan två hämtningar. */
const MIN_INTERVAL_MS = 10_000

export const useLightsStore = defineStore('lights', () => {
  const toasts = useToastStore()

  const items = ref<Light[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const loaded = ref(false)
  const lastLoad = ref(0)

  /** Lampor med en åtgärd på gång. */
  const busy = ref<Set<number>>(new Set())

  const byId = computed(() => new Map(items.value.map((l) => [l.id, l])))
  const isBusy = (id: number) => busy.value.has(id)
  const onCount = computed(() => items.value.filter((l) => l.on === true).length)

  function setBusy(id: number, on: boolean) {
    const next = new Set(busy.value)
    on ? next.add(id) : next.delete(id)
    busy.value = next
  }

  function message(err: unknown, fallback: string): string {
    if (err instanceof ApiError) {
      if (err.status === 503) return 'Govee är inte konfigurerat i API:t.'
      if (err.status === 502) return `Govee svarade inte: ${err.message}`
      return err.message
    }
    return err instanceof Error ? err.message : fallback
  }

  /** `force` kringgår intervallspärren, t.ex. efter en ändring. */
  async function load(silent = false, force = false) {
    const since = Date.now() - lastLoad.value
    if (!force && loaded.value && since < MIN_INTERVAL_MS) return

    if (!silent) loading.value = true
    try {
      items.value = await api.lights.list()
      error.value = null
      loaded.value = true
      lastLoad.value = Date.now()
    } catch (err) {
      error.value = message(err, 'Kunde inte hämta lampor.')
      if (!silent) toasts.error(error.value)
    } finally {
      loading.value = false
    }
  }

  /** Läser om en enskild lampa – billigare än hela listan efter en ändring. */
  async function refresh(id: number) {
    try {
      const fresh = await api.lights.get(id)
      items.value = items.value.map((l) => (l.id === id ? fresh : l))
      return fresh
    } catch {
      return null // sanningen kommer vid nästa fulla hämtning
    }
  }

  /**
   * Kör en ändring och läser om lampan efteråt.
   *
   * Govee bekräftar bara att kommandot togs emot, inte vad lampan landade på,
   * så det färska läget måste hämtas i stället för att gissas.
   */
  async function run(id: number, action: () => Promise<unknown>): Promise<boolean> {
    if (isBusy(id)) return false
    setBusy(id, true)
    try {
      await action()
      await refresh(id)
      lastLoad.value = Date.now()
      return true
    } catch (err) {
      toasts.error(message(err, 'Kunde inte styra lampan.'))
      await refresh(id)
      return false
    } finally {
      setBusy(id, false)
    }
  }

  function power(id: number, action: PowerAction) {
    // Optimistiskt: växlaren svarar direkt, läget rättas av omläsningen.
    if (action !== 'toggle') {
      items.value = items.value.map((l) => (l.id === id ? { ...l, on: action === 'on' } : l))
    } else {
      items.value = items.value.map((l) => (l.id === id ? { ...l, on: !(l.on === true) } : l))
    }
    return run(id, () => api.lights.power(id, action))
  }

  const set = (id: number, body: LightSet) => run(id, () => api.lights.set(id, body))

  async function rename(id: number, name: string) {
    const fresh = await api.lights.rename(id, name)
    items.value = items.value.map((l) => (l.id === id ? fresh : l))
    return fresh
  }

  async function sync() {
    if (loading.value) return
    loading.value = true
    try {
      const result = await api.lights.sync()
      await load(true, true)
      const added = result.added.length
      toasts.success(added ? `Synk klar – ${added} nya lampor.` : 'Synk klar – inget nytt.')
    } catch (err) {
      toasts.error(message(err, 'Synken misslyckades.'))
    } finally {
      loading.value = false
    }
  }

  return {
    items,
    loading,
    error,
    loaded,
    byId,
    onCount,
    isBusy,
    load,
    refresh,
    power,
    set,
    rename,
    sync,
  }
})
