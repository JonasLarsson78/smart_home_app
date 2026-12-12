/**
 * Minimal färgmatte för att hålla användarvalda färger läsbara.
 *
 * Fristående och utan beroenden, så den kan testas i Node utan DOM.
 * Referens: OKLab/OKLCH enligt Björn Ottossons definition, WCAG 2.1 för
 * relativ luminans och kontrastkvot.
 */

export type Rgb = [number, number, number]

/* --------------------------------------------------------- sRGB <-> linjärt */

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function parseHex(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1].slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export function toHex(rgb: Rgb): string {
  const part = (v: number) =>
    Math.round(clamp01(v) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${part(rgb[0])}${part(rgb[1])}${part(rgb[2])}`
}

/* ------------------------------------------------------------------ OKLCH  */

export interface Oklch {
  l: number
  c: number
  /** Nyans i radianer. */
  h: number
}

export function rgbToOklch([r, g, b]: Rgb): Oklch {
  const R = toLinear(r)
  const G = toLinear(g)
  const B = toLinear(b)

  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s

  return { l: L, c: Math.hypot(a, bb), h: Math.atan2(bb, a) }
}

export function oklchToRgb({ l: L, c: C, h: H }: Oklch): Rgb {
  const a = Math.cos(H) * C
  const bb = Math.sin(H) * C

  const l = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3

  return [
    clamp01(toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    clamp01(toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    clamp01(toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
  ]
}

/* ---------------------------------------------------------------- kontrast */

export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/** WCAG-kontrastkvot, 1–21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}
