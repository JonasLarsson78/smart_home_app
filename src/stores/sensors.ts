import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, api } from '@/api'
import type { BatteryLevel, Sensor } from '@/api'
import { useToastStore } from './toasts'

/** Under denna procentsats flaggas ett numeriskt batterivärde som lågt. */
export const LOW_BATTERY_PERCENT = 20

/**
 * Är batteriet värt att varna för?
 *
 * API:t rapporterar en nivå ("high"/"medium"/"low"), inte procent, så bara
 * "low" är en varning – "medium" är fortfarande gott och väl.
 */
export function isBatteryLow(sensor: Sensor): boolean {
  if (sensor.batteryLevel) return sensor.batteryLevel === 'low'
  return sensor.batteryPercent !== null && sensor.batteryPercent <= LOW_BATTERY_PERCENT
}

export function batterySeverity(sensor: Sensor): 'good' | 'warning' | 'critical' | 'neutral' {
  if (sensor.batteryLevel === 'high') return 'good'
  if (sensor.batteryLevel === 'medium') return 'warning'
  if (sensor.batteryLevel === 'low') return 'critical'

  const p = sensor.batteryPercent
  if (p === null) return 'neutral'
  if (p <= 10) return 'critical'
  if (p <= LOW_BATTERY_PERCENT) return 'warning'
  return 'good'
}

const LEVEL_LABEL: Record<BatteryLevel, string> = { high: 'Hög', medium: 'Medel', low: 'Låg' }

/** Visar procent när den finns, annars nivån i ord. Hittar inte på siffror. */
export function batteryText(sensor: Sensor): string {
  if (sensor.batteryPercent !== null) return `${sensor.batteryPercent} %`
  return sensor.batteryLevel ? LEVEL_LABEL[sensor.batteryLevel] : '–'
}

/** Mätarens fyllnadsgrad för en nivå – tre tydliga steg, inte en falsk procent. */
export function batteryFill(sensor: Sensor): number | null {
  if (sensor.batteryPercent !== null) return sensor.batteryPercent
  if (sensor.batteryLevel === 'high') return 100
  if (sensor.batteryLevel === 'medium') return 55
  if (sensor.batteryLevel === 'low') return 15
  return null
}

export const useSensorsStore = defineStore('sensors', () => {
  const toasts = useToastStore()

  const items = ref<Sensor[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const lastUpdated = ref<Date | null>(null)
  const loaded = ref(false)

  const byId = computed(() => new Map(items.value.map((s) => [s.id, s])))

  const lowBattery = computed(() => items.value.filter(isBatteryLow))

  const indoorAverage = computed(() => {
    const temps = items.value.map((s) => s.temperature).filter((t): t is number => t !== null)
    if (!temps.length) return null
    return temps.reduce((a, b) => a + b, 0) / temps.length
  })

  async function load(silent = false) {
    if (!silent) loading.value = true
    try {
      items.value = await api.sensors.list()
      error.value = null
      lastUpdated.value = new Date()
      loaded.value = true
    } catch (err) {
      error.value =
        err instanceof ApiError && err.isAuth
          ? 'API:t avvisade token (401). Kontrollera SMART_HOME_API_TOKEN.'
          : err instanceof Error
            ? err.message
            : 'Kunde inte hämta sensorer.'
      if (!silent) toasts.error(error.value)
    } finally {
      loading.value = false
    }
  }

  async function rename(sid: number, name: string) {
    const fresh = await api.sensors.rename(sid, name)
    items.value = items.value.map((s) => (s.id === sid ? fresh : s))
    return fresh
  }

  return {
    items,
    loading,
    error,
    lastUpdated,
    loaded,
    byId,
    lowBattery,
    indoorAverage,
    load,
    rename,
  }
})
