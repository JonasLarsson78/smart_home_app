/** Ikonnamn och deras path-data. Separat fil: `<script setup>` får inte exportera. */

export type IconName =
  | 'power'
  | 'plug'
  | 'layers'
  | 'thermometer'
  | 'droplet'
  | 'battery'
  | 'bolt'
  | 'clock'
  | 'calendar'
  | 'settings'
  | 'chevron-right'
  | 'chevron-left'
  | 'plus'
  | 'trash'
  | 'refresh'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'wifi-off'
  | 'pencil'
  | 'check'
  | 'close'
  | 'alert'
  | 'home'
  | 'history'
  // Rums- och apparatikoner – valbara per grupp.
  | 'lamp'
  | 'sofa'
  | 'bed'
  | 'pot'
  | 'coffee'
  | 'tree'
  | 'bath'
  | 'desk'
  | 'washer'
  | 'garage'
  | 'plant'
  | 'star'
  | 'snowflake'
  | 'music'
  | 'window'
  | 'car'
  | 'gamepad'
  | 'mic'
  | 'copy'
  // Fjärrkontroll
  | 'remote'
  | 'chevron-up'
  | 'chevron-down'
  | 'minus'
  | 'volume'
  | 'volume-off'
  | 'play'
  | 'pause'
  | 'stop'
  | 'menu'
  | 'arrow-left'
  | 'input'

export const ICON_PATHS: Record<IconName, string[]> = {
  power: ['M12 3v9', 'M7.5 6.3a7 7 0 1 0 9 0'],
  plug: ['M9 2v6', 'M15 2v6', 'M6 8h12v3a6 6 0 0 1-12 0z', 'M12 17v5'],
  layers: ['M12 3 3 8l9 5 9-5-9-5z', 'M3 13l9 5 9-5', 'M3 17.5l9 5 9-5'],
  thermometer: ['M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z'],
  droplet: ['M12 2.7 6.9 8.5a7 7 0 1 0 10.2 0z'],
  battery: ['M3 8h14v8H3z', 'M20 11v2', 'M6 11v2'],
  bolt: ['M13 2 4 14h6l-1 8 9-12h-6z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
  calendar: ['M4 6h16v15H4z', 'M4 11h16', 'M8 3v4', 'M16 3v4'],
  settings: [
    'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    'M19.4 14.6a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.3a1.9 1.9 0 1 1-3.8 0v-.2a1.6 1.6 0 0 0-2.7-1.2l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0-1.1-2.7h-.3a1.9 1.9 0 1 1 0-3.8h.2a1.6 1.6 0 0 0 1.2-2.7l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a1.9 1.9 0 1 1 3.8 0v.2a1.6 1.6 0 0 0 2.7 1.2l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.3a1.9 1.9 0 1 1 0 3.8h-.2a1.6 1.6 0 0 0-1.5 1z',
  ],
  'chevron-right': ['M9 5l7 7-7 7'],
  'chevron-left': ['M15 5l-7 7 7 7'],
  plus: ['M12 5v14', 'M5 12h14'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 14h10l1-14', 'M10 11v6', 'M14 11v6'],
  refresh: ['M20 11a8 8 0 1 0-2.3 6.3', 'M20 4v7h-7'],
  sun: [
    'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z',
    'M12 1.8v2.4',
    'M12 19.8v2.4',
    'M4.6 4.6l1.7 1.7',
    'M17.7 17.7l1.7 1.7',
    'M1.8 12h2.4',
    'M19.8 12h2.4',
    'M4.6 19.4l1.7-1.7',
    'M17.7 6.3l1.7-1.7',
  ],
  moon: ['M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'],
  monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4'],
  'wifi-off': [
    'M2 4l20 16',
    'M5 12.5a11 11 0 0 1 4-2.4',
    'M15 10.2a11 11 0 0 1 4 2.3',
    'M8.5 16a6 6 0 0 1 7 0',
    'M12 20h.01',
  ],
  pencil: ['M4 20h4L20 8l-4-4L4 16z', 'M14.5 5.5l4 4'],
  check: ['M4 12.5l5 5 11-11'],
  close: ['M5.5 5.5l13 13', 'M18.5 5.5l-13 13'],
  alert: ['M12 3 2.5 20h19z', 'M12 9v5', 'M12 17h.01'],
  home: ['M4 10.5 12 4l8 6.5V20H4z', 'M10 20v-6h4v6'],
  history: ['M12 21a9 9 0 1 0-8.7-11.3', 'M3 4v5h5', 'M12 8v4.5l3.5 2'],

  lamp: ['M8.5 3h7l3.5 8H5z', 'M12 11v7', 'M8 21h8'],
  sofa: [
    'M5 12V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V12',
    'M3 12h18v6H3z',
    'M6.5 18v2',
    'M17.5 18v2',
  ],
  bed: ['M2.5 18v-5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v5', 'M2.5 18h19', 'M7 11V7h10v4'],
  pot: ['M4.5 9h15v6.5a3.5 3.5 0 0 1-3.5 3.5H8a3.5 3.5 0 0 1-3.5-3.5z', 'M2 9h2.5', 'M19.5 9H22', 'M9.5 6V4', 'M14.5 6V4'],
  coffee: ['M4 8h12.5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16.5 9.5h2a3 3 0 0 1 0 6h-2', 'M4 21.5h12.5'],
  tree: ['M12 2.5 5 12.5h4l-3 5h12l-3-5h4z', 'M12 17.5v4'],
  bath: ['M3 11.5h18V15a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z', 'M7 11.5V5.5a2.2 2.2 0 0 1 4.4 0', 'M6 19v2', 'M18 19v2'],
  desk: ['M3 6.5h18v4H3z', 'M5.5 10.5V21', 'M18.5 10.5V21', 'M5.5 15h13'],
  washer: ['M4.5 2.5h15v19h-15z', 'M12 17.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M8 6h.01', 'M11 6h.01'],
  garage: ['M3 21V9.5L12 4l9 5.5V21', 'M7 21v-7.5h10V21', 'M7 17.5h10'],
  plant: ['M12 21.5v-8.5', 'M12 13c0-4 3-7.5 7.5-7.5C19.5 9.5 16.5 13 12 13z', 'M12 13c0-3.2-2.6-5.8-5.8-5.8C6.2 10.4 8.8 13 12 13z', 'M8.5 21.5h7'],
  star: ['M12 3.2l2.7 5.7 6 .8-4.4 4.2 1.1 6.1L12 17.2l-5.4 2.8 1.1-6.1L3.3 9.7l6-.8z'],
  snowflake: ['M12 2.5v19', 'M4 7l16 10', 'M20 7L4 17', 'M12 7l3-3', 'M12 7L9 4', 'M12 17l3 3', 'M12 17l-3 3'],
  music: ['M9.5 17V4.2l11-2V15', 'M9.5 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', 'M20.5 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
  window: ['M4 4h16v16H4z', 'M12 4v16', 'M4 12h16'],
  car: ['M5 13l2.2-6h9.6L19 13', 'M3 13h18v5H3z', 'M7 18v2', 'M17 18v2', 'M6.5 15.5h1', 'M16.5 15.5h1'],
  remote: [
    'M7 2.5h10a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z',
    'M12 6.5h.01',
    'M9 11h6',
    'M9 15h.01',
    'M12 15h.01',
    'M15 15h.01',
    'M12 18.5h.01',
  ],
  'chevron-up': ['M5 15l7-7 7 7'],
  'chevron-down': ['M5 9l7 7 7-7'],
  minus: ['M5 12h14'],
  volume: ['M11 5 6.5 9H3v6h3.5L11 19z', 'M15 9.5a3.5 3.5 0 0 1 0 5', 'M17.8 7a7 7 0 0 1 0 10'],
  'volume-off': ['M11 5 6.5 9H3v6h3.5L11 19z', 'M16 10l5 4', 'M21 10l-5 4'],
  play: ['M8 5.5v13l11-6.5z'],
  pause: ['M9.5 5.5v13', 'M14.5 5.5v13'],
  stop: ['M6.5 6.5h11v11h-11z'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  'arrow-left': ['M19 12H5', 'M11 18l-6-6 6-6'],
  input: ['M3 6h18v12H3z', 'M8 10v4', 'M12 10v4', 'M16 10v4'],
  mic: [
    'M12 14.5a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6.5a3 3 0 0 0 3 3z',
    'M5.5 11a6.5 6.5 0 0 0 13 0',
    'M12 17.5V21',
    'M8.5 21h7',
  ],
  copy: ['M9 9h11v11H9z', 'M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4'],
  gamepad: [
    'M3 16.5a9 9 0 0 1 2.2-10h13.6a9 9 0 0 1 2.2 10 3 3 0 0 1-5 1.2H8a3 3 0 0 1-5-1.2z',
    'M6.5 11h3.5',
    'M8.25 9.25v3.5',
    'M15 10.5h.01',
    'M17.5 12.5h.01',
  ],
}
