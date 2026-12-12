/** Skalor och axelmarkeringar för diagrammen. */

/** Jämna steg (1, 2, 2.5, 5, 10 ×10ⁿ) så axeln får läsbara tal. */
function niceStep(rough: number): number {
  if (rough <= 0) return 1
  const exponent = Math.floor(Math.log10(rough))
  const magnitude = 10 ** exponent
  const normalized = rough / magnitude
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return step * magnitude
}

export interface Domain {
  min: number
  max: number
  ticks: number[]
}

/**
 * Avrundar utåt till jämna tal och lägger tillbaka marginal när serien är platt.
 * `zeroBased` används för staplar, som alltid måste växa från noll.
 */
export function niceDomain(
  values: number[],
  { count = 4, zeroBased = false }: { count?: number; zeroBased?: boolean } = {},
): Domain {
  const finite = values.filter((v) => Number.isFinite(v))
  if (!finite.length) return { min: 0, max: 1, ticks: [0, 1] }

  let lo = Math.min(...finite)
  let hi = Math.max(...finite)

  if (zeroBased) lo = Math.min(0, lo)

  if (lo === hi) {
    // En helt platt serie skulle annars ge en nollhög skala.
    const pad = Math.abs(lo) > 1 ? Math.abs(lo) * 0.1 : 1
    lo -= pad
    hi += pad
    if (zeroBased) lo = Math.min(0, lo)
  }

  const step = niceStep((hi - lo) / Math.max(1, count))
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step

  const ticks: number[] = []
  // Flyttalsfel gör att max ibland missas; marginalen på step/2 fångar det.
  for (let v = min; v <= max + step / 2; v += step) {
    ticks.push(Math.abs(v) < step / 1e6 ? 0 : Number(v.toFixed(6)))
  }

  return { min, max, ticks }
}

/** Avbildar ett värde i [min,max] till ett pixelläge i [from,to]. */
export function linear(min: number, max: number, from: number, to: number) {
  const span = max - min
  if (span === 0) return () => (from + to) / 2
  return (v: number) => from + ((v - min) / span) * (to - from)
}

/** Delar upp en serie i sammanhängande bitar och hoppar över luckor (null). */
export function segments<T>(points: T[], hasValue: (p: T) => boolean): T[][] {
  const out: T[][] = []
  let current: T[] = []
  for (const p of points) {
    if (hasValue(p)) {
      current.push(p)
    } else if (current.length) {
      out.push(current)
      current = []
    }
  }
  if (current.length) out.push(current)
  return out
}

/** Väljer högst `max` jämnt spridda index, alltid med första och sista. */
export function spreadIndexes(length: number, max: number): number[] {
  if (length <= 0) return []
  if (length <= max) return Array.from({ length }, (_, i) => i)

  const step = (length - 1) / (max - 1)
  const picked = new Set<number>()
  for (let i = 0; i < max; i++) picked.add(Math.round(i * step))
  return [...picked].sort((a, b) => a - b)
}

/**
 * Minskar antalet punkter genom att medelvärdesbilda i luckor.
 *
 * En veckas statushistorik kan vara tusentals mätpunkter – fler än det finns
 * pixlar – och att rita alla gör linjen till en suddig massa utan att visa mer.
 * Luckor (null) bevaras så linjen fortsätter att brytas där mätningen saknas.
 */
export function downsample<T>(
  points: T[],
  maxPoints: number,
  getValue: (p: T) => number | null,
  build: (bucket: T[], value: number | null) => T,
): T[] {
  if (points.length <= maxPoints || maxPoints < 2) return points

  const size = points.length / maxPoints
  const out: T[] = []

  for (let i = 0; i < maxPoints; i++) {
    const bucket = points.slice(Math.floor(i * size), Math.max(Math.floor((i + 1) * size), Math.floor(i * size) + 1))
    if (!bucket.length) continue

    const nums = bucket.map(getValue).filter((v): v is number => v !== null)
    out.push(build(bucket, nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null))
  }

  return out
}
