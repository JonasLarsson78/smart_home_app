/** Svensk formatering av mätvärden och tider. */

const sv = 'sv-SE'

const dec1 = new Intl.NumberFormat(sv, { maximumFractionDigits: 1 })
const dec0 = new Intl.NumberFormat(sv, { maximumFractionDigits: 0 })
const clock = new Intl.DateTimeFormat(sv, { hour: '2-digit', minute: '2-digit' })
const dayMonth = new Intl.DateTimeFormat(sv, { day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat(sv, { dateStyle: 'medium', timeStyle: 'short' })
const weekday = new Intl.DateTimeFormat(sv, { weekday: 'short' })

export const EM_DASH = '–'

export function watt(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH
  // Under 1 kW är heltal lättare att läsa än decimaler.
  if (v >= 1000) return `${dec1.format(v / 1000)} kW`
  return `${v >= 10 ? dec0.format(v) : dec1.format(v)} W`
}

export function volt(v: number | null | undefined): string {
  return v === null || v === undefined ? EM_DASH : `${dec0.format(v)} V`
}

export function milliamp(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH
  return v >= 1000 ? `${dec1.format(v / 1000)} A` : `${dec0.format(v)} mA`
}

export function celsius(v: number | null | undefined): string {
  return v === null || v === undefined ? EM_DASH : `${dec1.format(v)}°`
}

export function percent(v: number | null | undefined): string {
  return v === null || v === undefined ? EM_DASH : `${dec0.format(v)} %`
}

export function minutesToDuration(mins: number | null | undefined): string {
  if (mins === null || mins === undefined) return EM_DASH
  const total = Math.max(0, Math.round(mins))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

function parse(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function time(value: string | Date | null | undefined): string {
  const d = parse(value)
  return d ? clock.format(d) : EM_DASH
}

export function dateTime(value: string | Date | null | undefined): string {
  const d = parse(value)
  return d ? full.format(d) : EM_DASH
}

export function shortDate(value: string | Date | null | undefined): string {
  const d = parse(value)
  return d ? dayMonth.format(d) : EM_DASH
}

export function shortWeekday(value: string | Date | null | undefined): string {
  const d = parse(value)
  return d ? weekday.format(d).replace('.', '') : EM_DASH
}

/** "nyss", "3 min sedan", "om 2 h" – relativt nu. */
export function relative(value: string | Date | null | undefined): string {
  const d = parse(value)
  if (!d) return EM_DASH

  const diffMs = d.getTime() - Date.now()
  const absMin = Math.abs(diffMs) / 60_000
  if (absMin < 1) return 'nyss'

  const rtf = new Intl.RelativeTimeFormat(sv, { numeric: 'auto' })
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['minute', 60],
    ['hour', 24],
    ['day', 7],
    ['week', 4.35],
    ['month', 12],
  ]

  let amount = diffMs / 60_000
  let unit: Intl.RelativeTimeFormatUnit = 'minute'
  for (const [name, divisor] of steps) {
    unit = name
    if (Math.abs(amount) < divisor) break
    amount /= divisor
  }
  return rtf.format(Math.round(amount), unit)
}

const DAY_LABELS: Record<string, string> = {
  alla: 'Varje dag',
  all: 'Varje dag',
  daily: 'Varje dag',
  weekdays: 'Vardagar',
  vardagar: 'Vardagar',
  weekend: 'Helger',
  helg: 'Helger',
  helger: 'Helger',
  mon: 'mån',
  tue: 'tis',
  wed: 'ons',
  thu: 'tors',
  fri: 'fre',
  sat: 'lör',
  sun: 'sön',
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri']
const WEEKEND = ['sat', 'sun']

/**
 * Gör ["weekdays"] eller ["mon","tue"] läsbart.
 *
 * API:t skickar alla sju dagarna uppräknade för ett dagligt schema, inte
 * "alla". Utan hopslagning blir det "mån, tis, ons, tors, fre, lör, sön",
 * vilket tar en hel rad för att säga "varje dag".
 */
export function days(list: string[] | null | undefined): string {
  if (!list?.length) return 'Varje dag'

  const keys = list.map((d) => d.toLowerCase())
  const set = new Set(keys)
  const has = (names: string[]) => names.every((n) => set.has(n))

  if (set.size === 7 && has([...WEEKDAYS, ...WEEKEND])) return 'Varje dag'
  if (set.size === 5 && has(WEEKDAYS)) return 'Vardagar'
  if (set.size === 2 && has(WEEKEND)) return 'Helger'

  const mapped = keys.map((d) => DAY_LABELS[d] ?? d)
  return mapped.length === 1 ? mapped[0] : mapped.join(', ')
}

export function sunLabel(sun: 'sunrise' | 'sunset', offsetMinutes: number | null): string {
  const base = sun === 'sunrise' ? 'Soluppgång' : 'Solnedgång'
  if (!offsetMinutes) return base
  const sign = offsetMinutes < 0 ? 'före' : 'efter'
  return `${minutesToDuration(Math.abs(offsetMinutes))} ${sign} ${base.toLowerCase()}`
}
