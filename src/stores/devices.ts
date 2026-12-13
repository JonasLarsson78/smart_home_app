/** Uttag och grupper i en store – en gruppåtgärd ändrar uttagens läge. */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError, api } from '@/api'
import type {
  Group,
  GroupActionResult,
  GroupIrInput,
  GroupLightInput,
  GroupPatch,
  Plug,
  PlugPatch,
  PowerAction,
} from '@/api'
import { useToastStore } from './toasts'

export const useDevicesStore = defineStore('devices', () => {
  const toasts = useToastStore()

  const plugs = ref<Plug[]>([])
  const groups = ref<Group[]>([])

  const loading = ref(false)
  const error = ref<string | null>(null)
  /** Sant bara när token/behörighet är problemet – kräver åtgärd i .env. */
  const authFailed = ref(false)
  const lastUpdated = ref<Date | null>(null)
  const loaded = ref(false)

  /** Nycklar som har en åtgärd på gång, t.ex. "plug:3" eller "group:1". */
  const busy = ref<Set<string>>(new Set())

  const isBusy = (key: string) => busy.value.has(key)

  function setBusy(key: string, on: boolean) {
    const next = new Set(busy.value)
    on ? next.add(key) : next.delete(key)
    busy.value = next
  }

  const plugById = computed(() => new Map(plugs.value.map((p) => [p.id, p])))
  const groupById = computed(() => new Map(groups.value.map((g) => [g.id, g])))

  const plugsOn = computed(() => plugs.value.filter((p) => p.on === true))
  const offlinePlugs = computed(() => plugs.value.filter((p) => p.online === false))

  /** Summerad effekt just nu. `null` om inget uttag rapporterar watt. */
  const totalWatt = computed(() => {
    const measured = plugs.value.filter((p) => typeof p.watt === 'number')
    if (!measured.length) return null
    return measured.reduce((sum, p) => sum + (p.watt ?? 0), 0)
  })

  function handle(err: unknown, fallback: string): string {
    if (err instanceof ApiError) {
      if (err.isAuth) {
        authFailed.value = true
        return 'Sessionen gäller inte längre. Logga in igen.'
      }
      return err.message
    }
    return err instanceof Error ? err.message : fallback
  }

  /**
   * Hämtar uttag och grupper. `silent` håller befintlig data synlig under
   * bakgrundsuppdateringar istället för att blinka till ett tomt skelett.
   */
  async function load(silent = false) {
    if (!silent) loading.value = true
    try {
      const [p, g] = await Promise.all([api.plugs.list(), api.groups.list()])
      plugs.value = p
      groups.value = g
      error.value = null
      authFailed.value = false
      lastUpdated.value = new Date()
      loaded.value = true
    } catch (err) {
      error.value = handle(err, 'Kunde inte hämta enheter.')
      if (!silent) toasts.error(error.value)
    } finally {
      loading.value = false
    }
  }

  /**
   * Slår samman ett färskt uttag med det vi redan har.
   *
   * `/plugs/{id}` svarar utan `ip` och `version` – de finns bara i listan –
   * så att skriva över posten rakt av skulle radera dem ur gränssnittet efter
   * varje toggling. Bara fält som faktiskt kom med får skriva över.
   */
  function merge(current: Plug, fresh: Plug): Plug {
    return {
      ...current,
      ...Object.fromEntries(Object.entries(fresh).filter(([, v]) => v !== null)),
      id: current.id,
    } as Plug
  }

  /** Läser om ett enskilt uttag – billigare än hela listan efter en toggling. */
  async function refreshPlug(id: number) {
    try {
      const fresh = await api.plugs.get(id)
      plugs.value = plugs.value.map((p) => (p.id === id ? merge(p, fresh) : p))
      return fresh
    } catch {
      return null // sanningen kommer vid nästa fulla uppdatering
    }
  }

  function applyLocalState(id: number, on: boolean) {
    plugs.value = plugs.value.map((p) => (p.id === id ? { ...p, on } : p))
  }

  async function setPlugPower(id: number, action: PowerAction) {
    const key = `plug:${id}`
    if (isBusy(key)) return

    const before = plugById.value.get(id)?.on ?? null
    const optimistic = action === 'toggle' ? !(before === true) : action === 'on'

    setBusy(key, true)
    applyLocalState(id, optimistic) // UI svarar direkt
    try {
      await api.plugs.power(id, action)
      await refreshPlug(id)
    } catch (err) {
      plugs.value = plugs.value.map((p) => (p.id === id ? { ...p, on: before } : p))
      toasts.error(handle(err, 'Åtgärden misslyckades.'))
    } finally {
      setBusy(key, false)
    }
  }

  /**
   * Styr en grupp och returnerar utfallet, som rymmer IR-apparaternas
   * resultat. `null` betyder att anropet misslyckades.
   */
  async function setGroupPower(
    gid: number,
    action: PowerAction,
  ): Promise<GroupActionResult | null> {
    const key = `group:${gid}`
    if (isBusy(key)) return null

    const group = groupById.value.get(gid)
    // En grupp med bara IR har inget läge att växla från; toggle räknas som på.
    const irOnly =
      (group?.plugs.length ?? 0) === 0 &&
      ((group?.ir.length ?? 0) > 0 || (group?.lights.length ?? 0) > 0)
    const optimistic = action === 'toggle' ? irOnly || !(group?.on === true) : action === 'on'
    const memberIds = new Set(group?.plugs.map((p) => p.id) ?? [])

    setBusy(key, true)
    // IR har inget läge – bara uttagsgrupper får en optimistisk växling.
    if (!irOnly) {
      groups.value = groups.value.map((g) => (g.id === gid ? { ...g, on: optimistic } : g))
    }
    if (memberIds.size) {
      plugs.value = plugs.value.map((p) => (memberIds.has(p.id) ? { ...p, on: optimistic } : p))
    }

    try {
      const result = await api.groups.power(gid, action)
      // Gruppen rör flera uttag; hämta allt för att få rätt sanning.
      await load(true)
      return result
    } catch (err) {
      toasts.error(handle(err, 'Kunde inte styra gruppen.'))
      await load(true)
      return null
    } finally {
      setBusy(key, false)
    }
  }

  async function updatePlug(id: number, patch: PlugPatch) {
    const fresh = await api.plugs.update(id, patch)
    plugs.value = plugs.value.map((p) => (p.id === id ? merge(p, fresh) : p))
    // PATCH-svaret kan sakna fält som bara listan har; en tyst
    // bakgrundsuppdatering ger den fullständiga bilden.
    void load(true)
    return fresh
  }

  async function syncFromTuya() {
    const key = 'sync'
    if (isBusy(key)) return
    setBusy(key, true)
    try {
      const found = await api.plugs.sync()
      await load(true)
      toasts.success(
        found.length ? `Synk klar – ${found.length} uttag hittades.` : 'Synk klar – inget nytt.',
      )
    } catch (err) {
      toasts.error(handle(err, 'Synken misslyckades.'))
    } finally {
      setBusy(key, false)
    }
  }

  async function createGroup(
    name: string,
    members: Array<number | string>,
    extra: {
      icon?: string
      color?: string
      alexaName?: string
      ir?: GroupIrInput[]
      lights?: GroupLightInput[]
    } = {},
  ) {
    const group = await api.groups.create({
      name,
      plugs: members,
      ...(extra.icon ? { icon: extra.icon } : {}),
      ...(extra.color ? { icon_color: extra.color } : {}),
      ...(extra.alexaName ? { alexa_name: extra.alexaName } : {}),
      ...(extra.ir ? { ir: extra.ir } : {}),
      ...(extra.lights ? { lights: extra.lights } : {}),
    })
    await load(true)
    return group
  }

  async function updateGroup(gid: number, patch: GroupPatch) {
    const group = await api.groups.update(gid, patch)
    // Optimistiskt: kortet visar den nya ikonen direkt, innan listan hunnit om.
    groups.value = groups.value.map((g) => (g.id === gid ? { ...g, ...group } : g))
    await load(true)
    return group
  }

  async function deleteGroup(gid: number) {
    await api.groups.remove(gid)
    groups.value = groups.value.filter((g) => g.id !== gid)
  }

  return {
    plugs,
    groups,
    loading,
    error,
    authFailed,
    lastUpdated,
    loaded,
    isBusy,
    plugById,
    groupById,
    plugsOn,
    offlinePlugs,
    totalWatt,
    load,
    refreshPlug,
    setPlugPower,
    setGroupPower,
    updatePlug,
    syncFromTuya,
    createGroup,
    updateGroup,
    deleteGroup,
  }
})
