/**
 * Gruppikoner.
 *
 * API:t lagrar `icon` som fritext. Frontend avgör hur strängen visas:
 * matchar den ett namn i appens ikonuppsättning ritas SVG-ikonen, annars
 * behandlas den som text och renderas som den är – vilket täcker emoji.
 * Är fältet tomt gissas en ikon från gruppens namn.
 */

import { ICON_PATHS, type IconName } from '@/components/ui/icons'

export const DEFAULT_GROUP_ICON: IconName = 'layers'

/** Urvalet i väljaren, i den ordning det visas. */
export const GROUP_ICON_CHOICES: Array<{ name: IconName; label: string }> = [
  { name: 'layers', label: 'Grupp' },
  { name: 'lamp', label: 'Lampa' },
  { name: 'sofa', label: 'Vardagsrum' },
  { name: 'bed', label: 'Sovrum' },
  { name: 'desk', label: 'Kontor' },
  { name: 'pot', label: 'Kök' },
  { name: 'coffee', label: 'Kaffe' },
  { name: 'bath', label: 'Badrum' },
  { name: 'washer', label: 'Tvätt' },
  { name: 'window', label: 'Fönster' },
  { name: 'tree', label: 'Utomhus' },
  { name: 'plant', label: 'Växter' },
  { name: 'snowflake', label: 'Jul' },
  { name: 'star', label: 'Barnrum' },
  { name: 'monitor', label: 'Skärm' },
  { name: 'gamepad', label: 'Spel' },
  { name: 'music', label: 'Musik' },
  { name: 'garage', label: 'Garage' },
  { name: 'car', label: 'Bil' },
  { name: 'sun', label: 'Sol' },
  { name: 'bolt', label: 'Ström' },
  { name: 'plug', label: 'Uttag' },
]

/**
 * Lucide-namn som pekar på appens motsvarighet.
 *
 * Appen använder egna inline-ikoner, inte Lucide, så namnen är bara delvis
 * desamma. Aliasen gör att ett Lucide-namn sparat via API:t ändå visas rätt
 * i stället för att falla tillbaka till text.
 */
const ALIASES: Record<string, IconName> = {
  'cooking-pot': 'pot',
  'chef-hat': 'pot',
  utensils: 'pot',
  'washing-machine': 'washer',
  'gamepad-2': 'gamepad',
  joystick: 'gamepad',
  sprout: 'plant',
  flower: 'plant',
  'flower-2': 'plant',
  leaf: 'plant',
  'tree-deciduous': 'tree',
  'tree-pine': 'tree',
  'bath-tub': 'bath',
  shower: 'bath',
  'shower-head': 'bath',
  'lamp-desk': 'lamp',
  'lamp-floor': 'lamp',
  lightbulb: 'lamp',
  'lightbulb-off': 'lamp',
  armchair: 'sofa',
  couch: 'sofa',
  tv: 'monitor',
  'tv-2': 'monitor',
  'monitor-speaker': 'monitor',
  screen: 'monitor',
  briefcase: 'desk',
  laptop: 'desk',
  'music-2': 'music',
  'music-4': 'music',
  speaker: 'music',
  headphones: 'music',
  'car-front': 'car',
  'parking-circle': 'garage',
  warehouse: 'garage',
  zap: 'bolt',
  'zap-off': 'bolt',
  power: 'power',
  'power-off': 'power',
  'sun-medium': 'sun',
  sunrise: 'sun',
  sunset: 'moon',
  'cloud-snow': 'snowflake',
  snow: 'snowflake',
  'blinds': 'window',
  'panel-top': 'window',
  'baby': 'star',
  'toy-brick': 'star',
  'sparkles': 'star',
  'layout-grid': 'layers',
  group: 'layers',
  boxes: 'layers',
  'house': 'home',
  thermometer: 'thermometer',
}

/** Första träffen vinner, så specifika ord står före allmänna. */
const NAME_HINTS: Array<[RegExp, IconName]> = [
  [/tvätt/i, 'washer'],
  [/garage|carport/i, 'garage'],
  [/\bbil\b|ladd/i, 'car'],
  [/jul|advent/i, 'snowflake'],
  [/bad|dusch|toalett|\bwc\b/i, 'bath'],
  [/sovrum|säng/i, 'bed'],
  [/barn|lek/i, 'star'],
  [/kontor|arbetsrum|skrivbord/i, 'desk'],
  [/kök|matsal/i, 'pot'],
  [/kaffe|bryggare/i, 'coffee'],
  [/vardagsrum|soffa|\btv\b/i, 'sofa'],
  [/utomhus|\bute\b|altan|trädgård|balkong|uteplats|veranda/i, 'tree'],
  [/växt|blomma|planta/i, 'plant'],
  [/musik|stereo|högtalar/i, 'music'],
  [/spel|gaming|konsol/i, 'gamepad'],
  [/dator|skärm|monitor/i, 'monitor'],
  [/fönster/i, 'window'],
  [/lampa|belysning|ljus|lykta|taklampa/i, 'lamp'],
]

/**
 * Gissar en ikon utifrån gruppens namn.
 *
 * Används när `icon` är tomt, så en ny grupp ser rätt ut direkt utan att
 * någon behöver välja.
 */
export function deriveGroupIcon(name: string): IconName {
  for (const [pattern, icon] of NAME_HINTS) {
    if (pattern.test(name)) return icon
  }
  return DEFAULT_GROUP_ICON
}

function normalizeKey(spec: string): string {
  return spec.trim().toLowerCase().replace(/[\s_]+/g, '-')
}

/** Sant när strängen namnger en ikon appen kan rita. */
export function isIconName(spec: string): boolean {
  const key = normalizeKey(spec)
  return key in ICON_PATHS || key in ALIASES
}

function toIconName(spec: string): IconName | null {
  const key = normalizeKey(spec)
  if (key in ICON_PATHS) return key as IconName
  return ALIASES[key] ?? null
}

/**
 * Klipper fritext till max två tecken.
 *
 * Emoji byggs ofta av flera kodpunkter (🛋️ = soffa + variationsväljare,
 * familjeemoji av ZWJ-sekvenser), så den måste delas på grafem – annars
 * halveras tecknet till något annat. Utan `Intl.Segmenter` faller vi tillbaka
 * på kodpunkter, vilket är bättre än `slice()` på UTF-16-enheter.
 */
function clampGraphemes(text: string, max = 2): string {
  try {
    const seg = new Intl.Segmenter('sv', { granularity: 'grapheme' })
    return [...seg.segment(text)].slice(0, max).map((s) => s.segment).join('')
  } catch {
    return Array.from(text).slice(0, max).join('')
  }
}

export type IconSpec =
  | { kind: 'icon'; name: IconName }
  /** Visas som text – emoji, eller vad som nu stod i fältet. */
  | { kind: 'text'; text: string }

/**
 * Avgör hur `group.icon` ska visas. `null` när fältet är tomt och anroparen
 * ska falla tillbaka på gissningen från namnet.
 */
export function resolveIconSpec(spec: string | null | undefined): IconSpec | null {
  const trimmed = spec?.trim()
  if (!trimmed) return null

  const name = toIconName(trimmed)
  if (name) return { kind: 'icon', name }

  const text = clampGraphemes(trimmed)
  return text ? { kind: 'text', text } : null
}

/** Ikonspec för en grupp, med gissning från namnet som sista utväg. */
export function groupIconSpec(group: { name: string; icon: string | null }): IconSpec {
  return resolveIconSpec(group.icon) ?? { kind: 'icon', name: deriveGroupIcon(group.name) }
}
