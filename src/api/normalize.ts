/**
 * Enda stället som känner till API:ts JSON-fältnamn.
 *
 * Namnen nedan är verifierade mot ett riktigt svar från API:t (2026-12-11),
 * inte gissade. Varje läsare accepterar dessutom ett par närliggande
 * stavningar, så ett omdöpt fält ger ett saknat värde istället för en krasch.
 */

import type {
  BatteryLevel,
  Group,
  GroupActionResult,
  GroupIrMember,
  GroupIrOutcome,
  GroupLightMember,
  GroupLightOutcome,
  IrDevice,
  IrSendResult,
  Light,
  LightSyncResult,
  HistoryEvent,
  MetricStats,
  Plug,
  PlugDayStats,
  Schedule,
  Sensor,
  SensorDayStats,
  SensorSample,
  StatusSample,
  SwitchAction,
  Timer,
  Tri,
} from './types'

type Raw = Record<string, unknown>

function isRecord(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Första nyckeln som finns och inte är null/undefined. */
function pick(o: Raw, ...keys: string[]): unknown {
  for (const k of keys) {
    const v = o[k]
    if (v !== undefined && v !== null) return v
  }
  return undefined
}

function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function str(v: unknown): string | null {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  return null
}

/** Tolkar på/av från boolean, 0/1 eller "on"/"off". Okänt → null. */
function tri(v: unknown): Tri {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    if (['on', 'true', '1', 'yes'].includes(s)) return true
    if (['off', 'false', '0', 'no'].includes(s)) return false
  }
  return null
}

function id(o: Raw, ...extra: string[]): number {
  return num(pick(o, 'id', ...extra)) ?? -1
}

function isoish(v: unknown): string | null {
  const s = str(v)
  if (!s) return null
  // "2026-12-11 07:00:00" utan T tolkas inte konsekvent i Safari.
  return /^\d{4}-\d{2}-\d{2} \d{2}:/.test(s) ? s.replace(' ', 'T') : s
}

function action(v: unknown, fallback: SwitchAction = 'off'): SwitchAction {
  const s = str(v)?.toLowerCase()
  return s === 'on' ? 'on' : s === 'off' ? 'off' : fallback
}

/** API:t skickar "high"/"medium"/"low", inte en procentsats. */
function batteryLevel(v: unknown): BatteryLevel | null {
  const s = str(v)?.trim().toLowerCase()
  if (s === 'high' || s === 'hög') return 'high'
  if (s === 'medium' || s === 'mid' || s === 'medel') return 'medium'
  if (s === 'low' || s === 'låg') return 'low'
  return null
}

/* -------------------------------------------------------------- entiteter */

export function toPlug(raw: unknown): Plug {
  const o = isRecord(raw) ? raw : {}

  return {
    id: id(o, 'plug_id'),
    name: str(pick(o, 'name')) ?? 'Namnlöst uttag',
    ip: str(pick(o, 'ip', 'ip_address')),
    version: str(pick(o, 'version', 'protocol_version')),
    on: tri(pick(o, 'on', 'is_on')),
    online: tri(pick(o, 'online')),
    // Bara uttag med mätning rapporterar dessa.
    watt: num(pick(o, 'power_w', 'watt', 'power')),
    volt: num(pick(o, 'voltage_v', 'volt', 'voltage')),
    milliamp: num(pick(o, 'current_ma', 'milliamp', 'current')),
    error: str(pick(o, 'error', 'message')),
  }
}

export function toSensor(raw: unknown): Sensor {
  const o = isRecord(raw) ? raw : {}
  const battery = pick(o, 'battery', 'battery_state')

  return {
    id: id(o, 'sensor_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös sensor',
    temperature: num(pick(o, 'temperature_c', 'temperature', 'temp')),
    humidity: num(pick(o, 'humidity_pct', 'humidity', 'hum')),
    batteryLevel: batteryLevel(battery),
    // Ett numeriskt batterivärde kan dyka upp senare; nivån har företräde.
    batteryPercent: num(pick(o, 'battery_pct', 'battery_percent')) ?? num(battery),
    online: tri(pick(o, 'online')),
    updatedAt: isoish(pick(o, 'time', 'updated_at', 'last_seen')),
  }
}

export function toGroup(raw: unknown): Group {
  const o = isRecord(raw) ? raw : {}
  const rawPlugs = pick(o, 'plugs')
  const plugs = Array.isArray(rawPlugs) ? rawPlugs.filter(isRecord).map(toPlug) : []

  // Fritext; tom sträng behandlas som "inget valt".
  const icon = str(pick(o, 'icon'))?.trim()
  const color = str(pick(o, 'icon_color', 'color'))?.trim()
  const alexa = str(pick(o, 'alexa_name'))?.trim()

  const rawIr = pick(o, 'ir')
  const rawLights = pick(o, 'lights')

  return {
    id: id(o, 'group_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös grupp',
    icon: icon ? icon : null,
    color: color ? color : null,
    alexaName: alexa ? alexa : null,
    on: tri(pick(o, 'on', 'is_on')),
    plugs,
    plugCount: num(pick(o, 'plug_count')) ?? plugs.length,
    ir: Array.isArray(rawIr) ? rawIr.map(toGroupIrMember) : [],
    lights: Array.isArray(rawLights) ? rawLights.map(toGroupLightMember) : [],
  }
}

/** "#rrggbb" i gemener, eller null. Allt annat kastas hellre än visas fel. */
function hexColor(v: unknown): string | null {
  const raw = str(v)?.trim().toLowerCase()
  if (!raw) return null
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(raw)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : null
}

export function toLight(raw: unknown): Light {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'light_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös lampa',
    // `device` visas aldrig – det är en intern adress.
    sku: str(pick(o, 'sku', 'model')),
    online: tri(pick(o, 'online')),
    on: tri(pick(o, 'on', 'is_on')),
    brightness: num(pick(o, 'brightness')),
    color: hexColor(pick(o, 'color')),
    kelvin: num(pick(o, 'kelvin', 'color_temp')),
    error: str(pick(o, 'error')),
  }
}

export function toGroupLightMember(raw: unknown): GroupLightMember {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'light_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös lampa',
    brightness: num(pick(o, 'brightness')),
    color: hexColor(pick(o, 'color')),
    kelvin: num(pick(o, 'kelvin')),
    // Bara med i detaljsvaret; listan läser inte lampornas läge.
    on: tri(pick(o, 'on')),
    error: str(pick(o, 'error')),
  }
}

function toGroupLightOutcome(raw: unknown): GroupLightOutcome {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'light_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös lampa',
    ok: tri(pick(o, 'ok')) ?? true,
    on: tri(pick(o, 'on')),
    error: str(pick(o, 'error')),
  }
}

export function toLightSyncResult(raw: unknown): LightSyncResult {
  const o = isRecord(raw) ? raw : {}
  const names = (v: unknown) =>
    Array.isArray(v) ? v.map((x) => (isRecord(x) ? (str(x.name) ?? '') : (str(x) ?? ''))).filter(Boolean) : []
  return {
    lights: num(pick(o, 'lights')) ?? 0,
    added: names(o.added),
    renamed: names(o.renamed),
  }
}

/** Lista med knappnamn; allt annat än strängar sållas bort. */
function keyList(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  return v.map((k) => str(k)?.trim()).filter((k): k is string => Boolean(k))
}

export function toIrDevice(raw: unknown): IrDevice {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'ir_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös apparat',
    // `product` visas aldrig – texten är på kinesiska.
    category: str(pick(o, 'category'))?.toLowerCase() ?? 'infrared',
    deviceId: str(pick(o, 'device_id')),
  }
}

export function toGroupIrMember(raw: unknown): GroupIrMember {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'ir_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös apparat',
    on: keyList(o.on),
    off: keyList(o.off),
  }
}

function toGroupIrOutcome(raw: unknown): GroupIrOutcome {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'ir_id'),
    name: str(pick(o, 'name')) ?? 'Namnlös apparat',
    keys: keyList(o.keys),
    // Saknas `ok` antar vi att det gick – API:t sätter bara false vid fel.
    ok: tri(pick(o, 'ok')) ?? true,
    error: str(pick(o, 'error')),
  }
}

export function toGroupActionResult(raw: unknown): GroupActionResult {
  const o = isRecord(raw) ? raw : {}
  return {
    action: str(pick(o, 'action')) ?? '',
    ok: num(pick(o, 'ok')) ?? 0,
    failed: num(pick(o, 'failed')) ?? 0,
    ir: Array.isArray(o.ir) ? o.ir.map(toGroupIrOutcome) : [],
    lights: Array.isArray(o.lights) ? o.lights.map(toGroupLightOutcome) : [],
  }
}

export function toIrSendResult(raw: unknown): IrSendResult {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'ir_id'),
    name: str(pick(o, 'name')) ?? '',
    sent: str(pick(o, 'sent')),
  }
}

export function toSchedule(raw: unknown): Schedule {
  const o = isRecord(raw) ? raw : {}
  const sun = str(pick(o, 'sun', 'sun_event'))?.toLowerCase()
  const days = pick(o, 'days', 'weekdays')

  return {
    id: id(o, 'schedule_id'),
    action: action(pick(o, 'action')),
    time: str(pick(o, 'time', 'at')),
    sun: sun === 'sunrise' || sun === 'sunset' ? sun : null,
    offsetMinutes: num(pick(o, 'offset_minutes', 'offset')),
    days: Array.isArray(days) ? days.map(String) : typeof days === 'string' ? [days] : [],
    // Saknas fältet antar vi aktivt – att visa ett körande schema som pausat
    // är värre än motsatsen.
    enabled: tri(pick(o, 'enabled', 'active')) ?? true,
  }
}

export function toTimer(raw: unknown): Timer {
  const o = isRecord(raw) ? raw : {}
  return {
    id: id(o, 'timer_id'),
    action: action(pick(o, 'action')),
    // API:t svarar med `run_at`; de övriga är kvar som skydd mot omdöpning.
    at: isoish(pick(o, 'run_at', 'at', 'fire_at', 'runs_at', 'due_at')),
    inMinutes: num(pick(o, 'in_minutes', 'minutes_left', 'remaining_minutes')),
  }
}

export function toHistoryEvent(raw: unknown): HistoryEvent {
  const o = isRecord(raw) ? raw : {}
  const client = str(pick(o, 'client_name'))
  const groupId = num(pick(o, 'group_id'))

  // API:t skickar ingen fritext, så detaljraden byggs av vem och via vad.
  const parts = [client, groupId !== null ? `via grupp ${groupId}` : null].filter(Boolean)

  return {
    id: num(pick(o, 'id')),
    at: isoish(pick(o, 'created_at', 'at', 'time')),
    action: str(pick(o, 'action')) ?? 'okänd',
    source: str(pick(o, 'source')),
    success: tri(pick(o, 'success')),
    detail: str(pick(o, 'detail', 'message', 'error')) ?? (parts.length ? parts.join(' · ') : null),
  }
}

export function toStatusSample(raw: unknown): StatusSample {
  const o = isRecord(raw) ? raw : {}
  return {
    at: isoish(pick(o, 'time', 'at', 'timestamp')) ?? '',
    on: tri(pick(o, 'is_on', 'on')),
    online: tri(pick(o, 'online')),
    watt: num(pick(o, 'power_w', 'watt', 'power')),
  }
}

export function toPlugDayStats(raw: unknown): PlugDayStats {
  const o = isRecord(raw) ? raw : {}
  return {
    date: str(pick(o, 'date', 'day')) ?? '',
    minutesOn: num(pick(o, 'on_minutes', 'minutes_on')),
    minutesOnline: num(pick(o, 'online_minutes', 'minutes_online')),
    measuredMinutes: num(pick(o, 'measured_minutes')),
    samples: num(pick(o, 'samples')),
  }
}

export function toSensorSample(raw: unknown): SensorSample {
  const o = isRecord(raw) ? raw : {}
  return {
    at: isoish(pick(o, 'time', 'at', 'timestamp')) ?? '',
    temperature: num(pick(o, 'temperature_c', 'temperature', 'temp')),
    humidity: num(pick(o, 'humidity_pct', 'humidity', 'hum')),
    batteryLevel: batteryLevel(pick(o, 'battery')),
  }
}

/** Hanterar både nästlat ({temperature_c:{min,max,avg}}) och flatt (temp_min). */
function metric(o: Raw, ...names: string[]): MetricStats {
  for (const n of names) {
    const nested = o[n]
    if (isRecord(nested)) {
      return {
        min: num(pick(nested, 'min')),
        max: num(pick(nested, 'max')),
        avg: num(pick(nested, 'avg', 'mean', 'average')),
      }
    }
  }
  const flat = (suffix: string) => num(pick(o, ...names.map((n) => `${n}_${suffix}`)))
  return { min: flat('min'), max: flat('max'), avg: flat('avg') }
}

export function toSensorDayStats(raw: unknown): SensorDayStats {
  const o = isRecord(raw) ? raw : {}
  return {
    date: str(pick(o, 'date', 'day')) ?? '',
    temperature: metric(o, 'temperature_c', 'temperature', 'temp'),
    humidity: metric(o, 'humidity_pct', 'humidity', 'hum'),
    readings: num(pick(o, 'readings', 'samples')),
  }
}

/* --------------------------------------------------------------- listor   */

/**
 * Plockar ut arrayen oavsett om API:t svarar med `[...]` eller slår in den i
 * ett objekt. API:t gör båda: `/plugs` ger en array, `/plugs/{id}/stats` ger
 * `{days:[...]}` och `/sensors/{id}/history` ger `{readings:[...]}`.
 */
export function toList<T>(raw: unknown, map: (r: unknown) => T, ...keys: string[]): T[] {
  if (Array.isArray(raw)) return raw.map(map)
  if (isRecord(raw)) {
    for (const k of [...keys, 'days', 'readings', 'data', 'items', 'results']) {
      if (Array.isArray(raw[k])) return (raw[k] as unknown[]).map(map)
    }
  }
  return []
}

/** Vissa svar slår in objektet, t.ex. `{plug: {...}}`. */
export function unwrap(raw: unknown, ...keys: string[]): unknown {
  if (isRecord(raw)) {
    for (const k of [...keys, 'data']) {
      if (isRecord(raw[k])) return raw[k]
    }
  }
  return raw
}
