/** Domänmodeller. Normaliserade – se `normalize.ts` för mappningen från API-JSON. */

export type PowerAction = 'on' | 'off' | 'toggle'
export type SwitchAction = 'on' | 'off'

/** `null` betyder "vet inte" (t.ex. uttaget svarade inte), inte "av". */
export type Tri = boolean | null

export interface Plug {
  id: number
  name: string
  ip: string | null
  version: string | null
  on: Tri
  online: Tri
  /** Momentan effekt i watt. Bara uttag med mätning rapporterar detta. */
  watt: number | null
  volt: number | null
  milliamp: number | null
  /** Felmeddelande från API:t när uttaget inte kunde läsas. */
  error: string | null
}

/**
 * API:t rapporterar batteri som en nivå ("high"), inte som procent. Att
 * översätta det till en siffra skulle hitta på precision som inte finns.
 */
export type BatteryLevel = 'high' | 'medium' | 'low'

export interface Sensor {
  id: number
  name: string
  temperature: number | null
  humidity: number | null
  batteryLevel: BatteryLevel | null
  /** Bara satt om API:t någon gång rapporterar batteri numeriskt. */
  batteryPercent: number | null
  online: Tri
  updatedAt: string | null
}

/**
 * IR skickar bara signaler – API:t får aldrig veta om TV:n faktiskt är på.
 * Därför finns inget på/av-läge här, och UI:t visar knappar i stället för
 * en växlare.
 */
export interface IrDevice {
  id: number
  name: string
  /** `infrared_tv`, `infrared_box`, eller annan `infrared_*`. */
  category: string
  deviceId: string | null
}

/**
 * En Govee-lampa.
 *
 * Till skillnad från IR har lampor ett KÄNT läge, så de visas med en riktig
 * växlare. Kunde läget inte läsas är on/brightness/color/kelvin alla `null`
 * och `error` förklarar varför.
 */
export interface Light {
  id: number
  name: string
  /** Modellbeteckning, t.ex. "H6099". Visas diskret. */
  sku: string | null
  online: Tri
  on: Tri
  /** 1–100 %. */
  brightness: number | null
  /** "#rrggbb" när lampan lyser i färg, annars null. */
  color: string | null
  /** 2000–9000 K när lampan lyser vitt, annars null. Aldrig satt ihop med color. */
  kelvin: number | null
  error: string | null
}

/**
 * En lampa som medlem i en grupp.
 *
 * `brightness`/`color`/`kelvin` sätts när gruppen slås på. Är de null behåller
 * lampan sin egen inställning – det används t.ex. för TV-listen, som följer
 * TV-bilden via sin kamera.
 */
export interface GroupLightMember {
  id: number
  name: string
  brightness: number | null
  color: string | null
  kelvin: number | null
  /** Bara satt i `GET /groups/{gid}`; listan läser inte lampornas läge. */
  on: Tri
  error: string | null
}

/** Resultatet för en lampa efter att gruppen styrts. */
export interface GroupLightOutcome {
  id: number
  name: string
  ok: boolean
  on: Tri
  error: string | null
}

/** En IR-apparat som medlem i en grupp, med knapparna som trycks. */
export interface GroupIrMember {
  id: number
  name: string
  /** Knappar i tryckordning. Tom lista = apparaten gör inget vid åtgärden. */
  on: string[]
  off: string[]
}

/** Resultatet för en IR-apparat efter att gruppen styrts. */
export interface GroupIrOutcome {
  id: number
  name: string
  keys: string[]
  ok: boolean
  error: string | null
}

/** Svaret från `POST /groups/{gid}/on|off`. */
export interface GroupActionResult {
  action: string
  ok: number
  failed: number
  ir: GroupIrOutcome[]
  lights: GroupLightOutcome[]
}

/** Svaret från ett IR-kommando. */
export interface IrSendResult {
  id: number
  name: string
  /** Knappen eller koden som skickades. */
  sent: string | null
}

export interface Group {
  id: number
  name: string
  /**
   * Fritext från API:t: antingen en emoji ("🛋️") eller namnet på en ikon i
   * appens uppsättning ("sofa"). Frontend avgör hur det visas – se
   * `resolveIconSpec()`. Tom/null = ikonen gissas från namnet.
   */
  icon: string | null
  /**
   * Färg på ikonen (API-fältet `icon_color`). Fritext, men ett namn ur
   * `GROUP_COLORS` ("blue", "amber") ger ett validerat steg per tema.
   * Se `src/utils/groupColors.ts`.
   */
  color: string | null
  /**
   * Engelskt namn som Alexa känner igen gruppen på, t.ex. "office" för
   * "Kontor". Alexa hör svenska namn dåligt, därför ett eget fält.
   */
  alexaName: string | null
  /**
   * Gruppen räknas som på om något uttag i den är på.
   *
   * Gäller BARA uttag. En grupp med enbart IR-apparater har inget läge alls –
   * API:t vet inte om TV:n är på.
   */
  on: Tri
  /** Finns på /groups/{gid}; listvyn ger oftast bara antal. */
  plugs: Plug[]
  plugCount: number
  /** Alltid en lista, ofta tom. */
  ir: GroupIrMember[]
  /** Alltid en lista, ofta tom. */
  lights: GroupLightMember[]
}

export interface Schedule {
  id: number
  action: SwitchAction
  /** "07:00" för klockslag, null när schemat styrs av solen. */
  time: string | null
  sun: 'sunrise' | 'sunset' | null
  offsetMinutes: number | null
  days: string[]
  enabled: boolean
}

export interface Timer {
  id: number
  action: SwitchAction
  /** ISO-tidpunkt när timern löser ut. */
  at: string | null
  /** Minuter kvar, när API:t rapporterar det istället för en tidpunkt. */
  inMinutes: number | null
}

export interface HistoryEvent {
  id: number | null
  at: string | null
  action: string
  /** Vad som utlöste händelsen: app, schema, timer, grupp … */
  source: string | null
  success: Tri
  detail: string | null
}

export interface StatusSample {
  at: string
  on: Tri
  online: Tri
  watt: number | null
}

export interface PlugDayStats {
  date: string
  minutesOn: number | null
  minutesOnline: number | null
  /** Minuter med mätdata. 0 betyder att dygnet saknar underlag. */
  measuredMinutes: number | null
  samples: number | null
}

export interface SensorSample {
  at: string
  temperature: number | null
  humidity: number | null
  batteryLevel: BatteryLevel | null
}

export interface MetricStats {
  min: number | null
  max: number | null
  avg: number | null
}

export interface SensorDayStats {
  date: string
  temperature: MetricStats
  humidity: MetricStats
  /** 0 = dygnet saknar mätningar helt. */
  readings: number | null
}

/* ------------------------------------------------------- request-payloads */

export interface PlugPatch {
  name?: string
  ip?: string
  version?: string
}

export type ScheduleCreate =
  | { action: SwitchAction; time: string; days?: string[] }
  | { action: SwitchAction; sun: 'sunrise' | 'sunset'; offset_minutes?: number; days?: string[] }

export type TimerCreate =
  | { action: SwitchAction; in_minutes: number }
  | { action: SwitchAction; at: string }

/* Payloads använder API:ts fältnamn rakt av. API:t avvisar okända fält
   strikt (`json: unknown field`), så stavningen måste stämma exakt. */

/** IR-medlem i en payload. `id` får vara nummer eller namn. */
export interface GroupIrInput {
  id: number | string
  /** Högst 10 knappar. Utelämnad blir `["power"]`, tom lista = gör inget. */
  on?: string[]
  off?: string[]
}

/**
 * Lampa i en payload. Bara ett id = lampan tänds och släcks med gruppen.
 * Med värden sätts de när gruppen slås på.
 */
export type GroupLightInput =
  | number
  | string
  | { id: number | string; brightness?: number; color?: string; kelvin?: number }

export interface GroupCreate {
  name: string
  plugs: Array<number | string>
  icon?: string
  icon_color?: string
  alexa_name?: string
  ir?: GroupIrInput[]
  lights?: GroupLightInput[]
}

export interface GroupPatch {
  name?: string
  /** ERSÄTTER hela medlemslistan – skicka alltid den fullständiga. */
  plugs?: Array<number | string>
  icon?: string
  icon_color?: string
  /** Tom sträng tar bort Alexa-namnet. */
  alexa_name?: string
  /** ERSÄTTER hela IR-listan. Utelämnad ändrar ingenting. */
  ir?: GroupIrInput[]
  /** ERSÄTTER hela lamplistan. `[]` tar bort alla. Utelämnad ändrar inget. */
  lights?: GroupLightInput[]
}

/** Fälten `POST /lights/{id}/set` tar emot. color och kelvin är ömsesidigt uteslutande. */
export interface LightSet {
  on?: boolean
  /** 1–100. */
  brightness?: number
  /** "#rrggbb". */
  color?: string
  /** 2000–9000. */
  kelvin?: number
}

/** Svaret från `POST /lights/sync`. */
export interface LightSyncResult {
  lights: number
  added: string[]
  renamed: string[]
}
