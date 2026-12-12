/**
 * Färger för gruppikoner.
 *
 * API:t lagrar `icon_color` som en hexfärg ("#f59e0b"). Frontend lagrar och
 * skickar exakt det värdet – ingen översättning, ingen temavariant i DB:t.
 *
 * LÄSBARHET: en godtycklig hexfärg fungerar inte i båda teman. `#f59e0b` ger
 * 2.15:1 mot den vita ytan och blir svårläst i ljust läge; `#ffff00` bara
 * 1.07:1. Därför körs färgen genom `safeIconColor()` vid rendering: klarar den
 * redan ≥3:1 mot båda ytorna används den EXAKT som sparad, annars flyttas bara
 * ljusheten, minimalt, tills den gör det. Nyans och mättnad rörs aldrig.
 *
 * Alla förval nedan passerar orörda.
 */

import {
  contrastRatio,
  oklchToRgb,
  parseHex,
  rgbToOklch,
  toHex,
  type Oklch,
  type Rgb,
} from './color'

interface GroupColorPreset {
  hex: string
  label: string
}

/**
 * Förvalda färger.
 *
 * Validerade med dataviz-validatorn mot BÅDA ytorna appen ritar på
 * (`#171d27` mörkt, `#ffffff` ljust): ljushetsband, kromafloor och ≥3:1
 * kontrast passerar för samtliga i båda lägena. Därför behövs bara ett
 * hexvärde per färg, och klämningen rör dem aldrig.
 *
 * Ordnade efter nyans så väljaren läser som ett färghjul.
 */
export const GROUP_COLOR_PRESETS: GroupColorPreset[] = [
  { hex: '#3987e5', label: 'Blå' },
  { hex: '#9085e9', label: 'Violett' },
  { hex: '#d55181', label: 'Rosa' },
  { hex: '#e66767', label: 'Röd' },
  { hex: '#d95926', label: 'Orange' },
  { hex: '#c98500', label: 'Gul' },
  { hex: '#199e70', label: 'Grön' },
]

const SHORT_HEX = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i
const FULL_HEX = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i

/**
 * Normaliserar till `#rrggbb`/`#rrggbbaa` i gemener, eller `null`.
 *
 * `#f80` expanderas till `#ff8800` eftersom API:t vill ha en hexfärg och den
 * långa formen är den entydiga.
 */
export function normalizeHex(spec: string | null | undefined): string | null {
  const trimmed = spec?.trim()
  if (!trimmed) return null

  const short = SHORT_HEX.exec(trimmed)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase()

  return FULL_HEX.test(trimmed) ? trimmed.toLowerCase() : null
}

/** Sant när färgen är en av förvalen, oavsett skiftläge. */
export function isPreset(spec: string | null | undefined): boolean {
  const hex = normalizeHex(spec)
  return hex !== null && GROUP_COLOR_PRESETS.some((p) => p.hex === hex)
}

/* ------------------------------------------------------------- läsbarhet  */

/** Ytorna ikonen kan hamna på. Samma värden som i global.scss. */
const SURFACE_DARK: Rgb = [0x17 / 255, 0x1d / 255, 0x27 / 255]
const SURFACE_LIGHT: Rgb = [1, 1, 1]

/** WCAG-golvet för grafik och stora element. */
const MIN_CONTRAST = 3

function clearsBothSurfaces(rgb: Rgb): boolean {
  return (
    contrastRatio(rgb, SURFACE_DARK) >= MIN_CONTRAST &&
    contrastRatio(rgb, SURFACE_LIGHT) >= MIN_CONTRAST
  )
}

/**
 * Gör en färg läsbar mot både den mörka och den ljusa ytan.
 *
 * Klarar färgen redan kravet returneras den oförändrad – det gäller alla
 * förval, så en vald färg renderas exakt som den är sparad. Annars söks den
 * NÄRMASTE ljusheten som fungerar, med nyans och kroma bevarade, så
 * användarens färgval känns igen.
 *
 * Mycket mättade färger kan sakna en giltig ljushet; då sänks mättnaden i
 * steg. Går det ändå inte returneras `null` och anroparen använder sin
 * standardfärg, hellre än en ikon som inte syns.
 */
export function safeIconColor(hex: string): string | null {
  const rgb = parseHex(hex)
  if (!rgb) return null
  if (clearsBothSurfaces(rgb)) return hex

  const { l, c, h } = rgbToOklch(rgb)

  /**
   * Kontrollen görs på den KVANTISERADE färgen, inte flyttalsvarianten.
   * `toHex()` rundar till 8 bitar per kanal, vilket kan flytta luminansen
   * precis under gränsen – då hade en färg som mätt 3.00 renderats som 2.99.
   */
  function usable(candidate: Oklch): string | null {
    const hexCandidate = toHex(oklchToRgb(candidate))
    const quantized = parseHex(hexCandidate)
    return quantized && clearsBothSurfaces(quantized) ? hexCandidate : null
  }

  // Söker utåt från originalets ljushet, så ändringen blir så liten som möjligt.
  for (const chroma of [c, c * 0.8, c * 0.6, c * 0.4, c * 0.2, 0]) {
    // Hela ljushetsskalan måste täckas: svart (L 0) behöver flytta ~0.52.
    for (let step = 0; step <= 1; step += 0.004) {
      for (const candidateL of step === 0 ? [l] : [l - step, l + step]) {
        if (candidateL < 0 || candidateL > 1) continue
        const found = usable({ l: candidateL, c: chroma, h })
        if (found) return found // första träffen är redan den närmaste
      }
    }
  }

  return null
}

/**
 * Inline-stil för elementet som ska bära färgen.
 *
 * Saknas eller är färgen ogiltig returneras `undefined`, och mottagaren
 * använder sin standardfärg via `var(--group-color-safe, …)`.
 */
export function groupColorStyle(
  group: { color: string | null },
): Record<string, string> | undefined {
  const hex = normalizeHex(group.color)
  if (!hex) return undefined

  const safe = safeIconColor(hex)
  return safe ? { '--group-color-safe': safe } : undefined
}
