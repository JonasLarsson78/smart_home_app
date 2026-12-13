/** Visar vilken färg en lampa lyser med. */

import type { Light } from '@/api'

/** Reglagets gränser. Govee klarar 2000–9000, men 2700–6500 är det användbara. */
export const KELVIN_MIN = 2700
export const KELVIN_MAX = 6500
export const KELVIN_DEFAULT = 3700

export const BRIGHTNESS_MIN = 1
export const BRIGHTNESS_MAX = 100

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Färgtemperatur till en synlig färg.
 *
 * Approximation efter Tanner Hellands kurvanpassning till svartkroppsstrålning.
 * Exakthet spelar ingen roll här – pricken ska bara läsas som "varmt gult"
 * eller "kallt blåvitt", inte matcha lampan på nyansen.
 */
export function kelvinToHex(kelvin: number): string {
  const t = clamp(kelvin, 1000, 40000) / 100

  const red =
    t <= 66 ? 255 : clamp(329.698727446 * (t - 60) ** -0.1332047592, 0, 255)

  const green =
    t <= 66
      ? clamp(99.4708025861 * Math.log(t) - 161.1195681661, 0, 255)
      : clamp(288.1221695283 * (t - 60) ** -0.0755148492, 0, 255)

  const blue =
    t >= 66
      ? 255
      : t <= 19
        ? 0
        : clamp(138.5177312231 * Math.log(t - 10) - 305.0447927307, 0, 255)

  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0')
  return `#${hex(red)}${hex(green)}${hex(blue)}`
}

/**
 * Färgen pricken ska visa.
 *
 * `null` när lampan är släckt, offline eller har okänt läge – då ska pricken
 * inte påstå en färg. Bara ett av `color` och `kelvin` är någonsin satt.
 */
export function lightSwatch(light: Pick<Light, 'on' | 'color' | 'kelvin'>): string | null {
  if (light.on !== true) return null
  if (light.color) return light.color
  if (light.kelvin !== null) return kelvinToHex(light.kelvin)
  return null
}

/** Kort beskrivning av läget, för texten under namnet. */
export function describeLight(light: Light): string {
  if (light.online === false) return 'Offline'
  if (light.error) return 'Okänt läge'
  if (light.on === null) return 'Okänt läge'
  if (light.on === false) return 'Släckt'

  const parts: string[] = ['Tänd']
  if (light.brightness !== null) parts.push(`${light.brightness} %`)
  if (light.color) parts.push(light.color)
  else if (light.kelvin !== null) parts.push(`${light.kelvin} K`)
  return parts.join(' · ')
}

/** Läget går bara att ändra när lampan svarar. */
export function isControllable(light: Light): boolean {
  return light.online !== false && !light.error
}
