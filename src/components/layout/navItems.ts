import type { IconName } from '../ui/icons'

export interface NavItem {
  to: { name: string }
  label: string
  icon: IconName
  /** Rutter som också ska markera posten som aktiv (detaljsidor). */
  matches?: string[]
  /**
   * Ligger bakom "Mer" i tabbaren i stället för att ha en egen flik.
   *
   * Tabbaren rymmer fem poster på en telefon innan etiketterna blir
   * oläsliga, och appen har fler sidor än så. Sidomenyn på desktop visar
   * alla platt – där finns utrymmet.
   */
  secondary?: boolean
}

/** Allt i sidomenyn, i ordning. */
export const NAV_ITEMS: NavItem[] = [
  { to: { name: 'dashboard' }, label: 'Hem', icon: 'home' },
  { to: { name: 'plugs' }, label: 'Uttag', icon: 'plug', matches: ['plug'] },
  { to: { name: 'groups' }, label: 'Grupper', icon: 'layers', matches: ['group'] },
  { to: { name: 'lights' }, label: 'Lampor', icon: 'lamp' },
  {
    to: { name: 'sensors' },
    label: 'Sensorer',
    icon: 'thermometer',
    matches: ['sensor'],
    secondary: true,
  },
  { to: { name: 'ir' }, label: 'TV & IR', icon: 'remote', secondary: true },
  { to: { name: 'alexa' }, label: 'Alexa', icon: 'mic', secondary: true },
  { to: { name: 'settings' }, label: 'Inställningar', icon: 'settings', secondary: true },
]

/** De fyra posterna som får en egen flik; resten nås via "Mer". */
export const TAB_ITEMS = NAV_ITEMS.filter((i) => !i.secondary)

/** Posterna bakom "Mer". */
export const MORE_ITEMS = NAV_ITEMS.filter((i) => i.secondary)

/** Sant när rutten hör till posten. */
export function matchesRoute(item: NavItem, routeName: string): boolean {
  return routeName === item.to.name || (item.matches?.includes(routeName) ?? false)
}
