/** Knappar och kategorier för IR-apparater. */

import type { IconName } from '@/components/ui/icons'

/** Knapparna som går att bygga grupp-automationer av. */
export const IR_KEYS = [
  'power',
  'menu',
  'ok',
  'back',
  'exit',
  'home',
  'mute',
  'input',
  'play',
  'pause',
  'stop',
  'hdmi1',
  'hdmi2',
  'hdmi3',
  'hdmi4',
] as const

export type IrKey = (typeof IR_KEYS)[number]

const LABELS: Record<string, string> = {
  power: 'Av/på',
  menu: 'Meny',
  ok: 'OK',
  back: 'Tillbaka',
  exit: 'Avsluta',
  home: 'Hem',
  mute: 'Ljud av',
  input: 'Källa',
  play: 'Spela',
  pause: 'Paus',
  stop: 'Stopp',
  hdmi1: 'HDMI 1',
  hdmi2: 'HDMI 2',
  hdmi3: 'HDMI 3',
  hdmi4: 'HDMI 4',
  up: 'Upp',
  down: 'Ner',
  left: 'Vänster',
  right: 'Höger',
}

/** Okända knappar visas som de är – bättre än att dölja dem. */
export function keyLabel(key: string): string {
  return LABELS[key.toLowerCase()] ?? key
}

/** API:t tar emot högst tio knappar per lista. */
export const MAX_KEYS = 10

/* ------------------------------------------------------------ kategorier */

export interface IrCategoryInfo {
  label: string
  icon: IconName
  /** Spela/paus visas bara för apparater som spelar upp något. */
  hasTransport: boolean
}

const CATEGORIES: Record<string, IrCategoryInfo> = {
  infrared_tv: { label: 'TV', icon: 'monitor', hasTransport: false },
  infrared_box: { label: 'TV-box', icon: 'gamepad', hasTransport: true },
  infrared_ac: { label: 'Luftkonditionering', icon: 'thermometer', hasTransport: false },
  infrared_fan: { label: 'Fläkt', icon: 'refresh', hasTransport: false },
  infrared_light: { label: 'Belysning', icon: 'lamp', hasTransport: false },
  infrared_audio: { label: 'Ljud', icon: 'music', hasTransport: true },
  infrared_stb: { label: 'Digitalbox', icon: 'gamepad', hasTransport: true },
}

/** Okänd `infrared_*` faller tillbaka på en generisk fjärrkontroll. */
export function categoryInfo(category: string): IrCategoryInfo {
  return (
    CATEGORIES[category.toLowerCase()] ?? {
      label: 'IR-apparat',
      icon: 'remote',
      hasTransport: false,
    }
  )
}
