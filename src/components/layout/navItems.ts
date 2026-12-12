import type { IconName } from '../ui/icons'

export interface NavItem {
  to: { name: string }
  label: string
  icon: IconName
  /** Rutter som också ska markera posten som aktiv (detaljsidor). */
  matches?: string[]
}

/** Max fem poster – fler blir för trånga i tabbaren på en telefon. */
export const NAV_ITEMS: NavItem[] = [
  { to: { name: 'dashboard' }, label: 'Hem', icon: 'home' },
  { to: { name: 'plugs' }, label: 'Uttag', icon: 'plug', matches: ['plug'] },
  { to: { name: 'groups' }, label: 'Grupper', icon: 'layers', matches: ['group'] },
  { to: { name: 'sensors' }, label: 'Sensorer', icon: 'thermometer', matches: ['sensor'] },
  { to: { name: 'settings' }, label: 'Inställningar', icon: 'settings' },
]
