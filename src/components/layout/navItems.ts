import type { IconName } from '../ui/icons'

export interface NavItem {
  to: { name: string }
  label: string
  icon: IconName
  /** Rutter som också ska markera posten som aktiv (detaljsidor). */
  matches?: string[]
  /**
   * Visas bara i sidomenyn, inte i tabbaren.
   *
   * Tabbaren rymmer fem poster på en telefon; en sjätte gör etiketterna
   * oläsliga. Sekundära sidor nås i stället via Inställningar.
   */
  secondary?: boolean
}

/** Allt i sidomenyn. Tabbaren visar bara de icke-sekundära. */
export const NAV_ITEMS: NavItem[] = [
  { to: { name: 'dashboard' }, label: 'Hem', icon: 'home' },
  { to: { name: 'plugs' }, label: 'Uttag', icon: 'plug', matches: ['plug'] },
  { to: { name: 'groups' }, label: 'Grupper', icon: 'layers', matches: ['group'] },
  { to: { name: 'sensors' }, label: 'Sensorer', icon: 'thermometer', matches: ['sensor'] },
  { to: { name: 'lights' }, label: 'Lampor', icon: 'lamp', secondary: true },
  { to: { name: 'ir' }, label: 'TV & IR', icon: 'remote', secondary: true },
  { to: { name: 'alexa' }, label: 'Alexa', icon: 'mic', secondary: true },
  { to: { name: 'settings' }, label: 'Inställningar', icon: 'settings' },
]

/** Posterna som får plats i tabbaren. */
export const TAB_ITEMS = NAV_ITEMS.filter((i) => !i.secondary)
