/** Typade funktioner för varje route i API:t. */

import { http } from './client'
import {
  toGroup,
  toGroupActionResult,
  toHistoryEvent,
  toIrDevice,
  toIrSendResult,
  toList,
  toPlug,
  toPlugDayStats,
  toSchedule,
  toSensor,
  toSensorDayStats,
  toSensorSample,
  toStatusSample,
  toTimer,
  unwrap,
} from './normalize'
import type {
  Group,
  GroupActionResult,
  GroupCreate,
  GroupPatch,
  HistoryEvent,
  IrDevice,
  IrSendResult,
  Plug,
  PlugDayStats,
  PlugPatch,
  PowerAction,
  Schedule,
  ScheduleCreate,
  Sensor,
  SensorDayStats,
  SensorSample,
  StatusSample,
  Timer,
  TimerCreate,
} from './types'

export * from './types'
export { ApiError } from './client'

/** id kan vara nummer eller namn – namn måste URL-kodas. */
type Id = number | string
const seg = (id: Id) => encodeURIComponent(String(id))

/**
 * Läsanrop tar en AbortSignal så en vy kan överge ett svar den inte längre
 * vill ha – t.ex. när man snabbt byter från 7 dygn till 24 h.
 */
export interface ReadOptions {
  signal?: AbortSignal
}

/* ----------------------------------------------------------------- uttag  */

export const plugs = {
  list: async (opts?: ReadOptions): Promise<Plug[]> =>
    toList(await http.get('/plugs', undefined, opts), toPlug, 'plugs'),

  get: async (id: Id, opts?: ReadOptions): Promise<Plug> =>
    toPlug(unwrap(await http.get(`/plugs/${seg(id)}`, undefined, opts), 'plug')),

  /** Hämtar nya/flyttade uttag från Tuya-appen. Kan ta en stund. */
  sync: async (): Promise<Plug[]> =>
    toList(await http.post('/plugs/sync', undefined, { timeoutMs: 90_000 }), toPlug, 'plugs'),

  update: async (id: Id, patch: PlugPatch): Promise<Plug> =>
    toPlug(unwrap(await http.patch(`/plugs/${seg(id)}`, patch), 'plug')),

  power: async (id: Id, action: PowerAction): Promise<void> => {
    await http.post(`/plugs/${seg(id)}/${action}`)
  },

  history: async (id: Id, limit = 50, opts?: ReadOptions): Promise<HistoryEvent[]> =>
    toList(
      await http.get(`/plugs/${seg(id)}/history`, { limit }, opts),
      toHistoryEvent,
      'history',
      'events',
    ),

  statusHistory: async (id: Id, hours = 24, opts?: ReadOptions): Promise<StatusSample[]> =>
    toList(
      await http.get(`/plugs/${seg(id)}/status-history`, { hours }, opts),
      toStatusSample,
      'history',
      'samples',
    ),

  stats: async (id: Id, days = 7, opts?: ReadOptions): Promise<PlugDayStats[]> =>
    toList(
      await http.get(`/plugs/${seg(id)}/stats`, { days }, opts),
      toPlugDayStats,
      'stats',
      'days',
    ),

  schedules: async (id: Id, opts?: ReadOptions): Promise<Schedule[]> =>
    toList(await http.get(`/plugs/${seg(id)}/schedules`, undefined, opts), toSchedule, 'schedules'),

  createSchedule: async (id: Id, body: ScheduleCreate): Promise<Schedule> =>
    toSchedule(unwrap(await http.post(`/plugs/${seg(id)}/schedules`, body), 'schedule')),

  timers: async (id: Id, opts?: ReadOptions): Promise<Timer[]> =>
    toList(await http.get(`/plugs/${seg(id)}/timers`, undefined, opts), toTimer, 'timers'),

  createTimer: async (id: Id, body: TimerCreate): Promise<Timer> =>
    toTimer(unwrap(await http.post(`/plugs/${seg(id)}/timers`, body), 'timer')),
}

/* --------------------------------------------------------------- grupper  */

export const groups = {
  list: async (opts?: ReadOptions): Promise<Group[]> =>
    toList(await http.get('/groups', undefined, opts), toGroup, 'groups'),

  get: async (gid: Id, opts?: ReadOptions): Promise<Group> =>
    toGroup(unwrap(await http.get(`/groups/${seg(gid)}`, undefined, opts), 'group')),

  create: async (body: GroupCreate): Promise<Group> =>
    toGroup(unwrap(await http.post('/groups', body), 'group')),

  /** `plugs` ersätter hela medlemslistan – skicka alltid den fullständiga. */
  update: async (gid: Id, patch: GroupPatch): Promise<Group> =>
    toGroup(unwrap(await http.patch(`/groups/${seg(gid)}`, patch), 'group')),

  /** Tar bort gruppen. Uttagen i den påverkas inte. */
  remove: async (gid: Id): Promise<void> => {
    await http.del(`/groups/${seg(gid)}`)
  },

  /** Svaret rymmer utfallet per uttag och IR-apparat. */
  power: async (gid: Id, action: PowerAction): Promise<GroupActionResult> =>
    toGroupActionResult(
      await http.post(`/groups/${seg(gid)}/${action}`, undefined, { timeoutMs: 60_000 }),
    ),

  history: async (gid: Id, limit = 50, opts?: ReadOptions): Promise<HistoryEvent[]> =>
    toList(
      await http.get(`/groups/${seg(gid)}/history`, { limit }, opts),
      toHistoryEvent,
      'history',
      'events',
    ),

  schedules: async (gid: Id, opts?: ReadOptions): Promise<Schedule[]> =>
    toList(await http.get(`/groups/${seg(gid)}/schedules`, undefined, opts), toSchedule, 'schedules'),

  createSchedule: async (gid: Id, body: ScheduleCreate): Promise<Schedule> =>
    toSchedule(unwrap(await http.post(`/groups/${seg(gid)}/schedules`, body), 'schedule')),

  timers: async (gid: Id, opts?: ReadOptions): Promise<Timer[]> =>
    toList(await http.get(`/groups/${seg(gid)}/timers`, undefined, opts), toTimer, 'timers'),

  createTimer: async (gid: Id, body: TimerCreate): Promise<Timer> =>
    toTimer(unwrap(await http.post(`/groups/${seg(gid)}/timers`, body), 'timer')),
}

/* ------------------------------------------------------- IR-apparater     */

/**
 * IR skickar bara signaler. Det finns medvetet ingen status-endpoint här –
 * API:t kan inte veta om TV:n är på, så UI:t visar knappar, inte ett läge.
 *
 * Apparaterna läggs till i Smart Life-appen och hämtas av API:t. Frontend kan
 * bara lista, döpa om och styra.
 */
export const ir = {
  list: async (opts?: ReadOptions): Promise<IrDevice[]> =>
    toList(await http.get('/ir', undefined, opts), toIrDevice, 'ir', 'devices'),

  /** 409 om namnet redan används. */
  rename: async (id: Id, name: string): Promise<IrDevice> =>
    toIrDevice(unwrap(await http.patch(`/ir/${seg(id)}`, { name }), 'ir')),

  /** Skickar av/på-koden (Power). */
  power: async (id: Id, action: 'on' | 'off'): Promise<IrSendResult> =>
    toIrSendResult(await http.post(`/ir/${seg(id)}/${action}`)),

  /** Trycker på en knapp, t.ex. `menu`, `ok`, `hdmi1`. */
  key: async (id: Id, key: string): Promise<IrSendResult> =>
    toIrSendResult(await http.post(`/ir/${seg(id)}/keys/${seg(key)}`)),

  /** Volym, −5 till 5. */
  volume: async (id: Id, value: number): Promise<IrSendResult> =>
    toIrSendResult(
      await http.post(`/ir/${seg(id)}/command`, { code: 'volume_control', value }),
    ),

  channel: async (id: Id, value: number): Promise<IrSendResult> =>
    toIrSendResult(
      await http.post(`/ir/${seg(id)}/command`, { code: 'channel_control', value }),
    ),

  direction: async (
    id: Id,
    value: 'up' | 'down' | 'left' | 'right',
  ): Promise<IrSendResult> =>
    toIrSendResult(await http.post(`/ir/${seg(id)}/command`, { code: 'direction', value })),
}

/* -------------------------------------------------------------- sensorer  */

export const sensors = {
  list: async (opts?: ReadOptions): Promise<Sensor[]> =>
    toList(await http.get('/sensors', undefined, opts), toSensor, 'sensors'),

  get: async (sid: Id, opts?: ReadOptions): Promise<Sensor> =>
    toSensor(unwrap(await http.get(`/sensors/${seg(sid)}`, undefined, opts), 'sensor')),

  rename: async (sid: Id, name: string): Promise<Sensor> =>
    toSensor(unwrap(await http.patch(`/sensors/${seg(sid)}`, { name }), 'sensor')),

  /** `hours` max 2160 (90 dygn). */
  history: async (sid: Id, hours = 24, opts?: ReadOptions): Promise<SensorSample[]> =>
    toList(
      await http.get(`/sensors/${seg(sid)}/history`, { hours: Math.min(hours, 2160) }, opts),
      toSensorSample,
      'history',
      'samples',
    ),

  /** `days` max 365. */
  stats: async (sid: Id, days = 7, opts?: ReadOptions): Promise<SensorDayStats[]> =>
    toList(
      await http.get(`/sensors/${seg(sid)}/stats`, { days: Math.min(days, 365) }, opts),
      toSensorDayStats,
      'stats',
      'days',
    ),
}

/* ----------------------------------------------- scheman & timers (globalt) */

export const schedules = {
  setEnabled: async (sid: Id, enabled: boolean): Promise<Schedule> =>
    toSchedule(unwrap(await http.patch(`/schedules/${seg(sid)}`, { enabled }), 'schedule')),

  remove: async (sid: Id): Promise<void> => {
    await http.del(`/schedules/${seg(sid)}`)
  },
}

export const timers = {
  remove: async (tid: Id): Promise<void> => {
    await http.del(`/timers/${seg(tid)}`)
  },
}

export const api = { plugs, groups, sensors, ir, schedules, timers }
