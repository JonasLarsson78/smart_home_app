<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError, api, type Plug, type ScheduleCreate, type TimerCreate } from '@/api'
import { useAsync } from '@/composables/useAsync'
import { useDevicesStore } from '@/stores/devices'
import { useToastStore } from '@/stores/toasts'
import { groupColorStyle } from '@/utils/groupColors'
import GroupForm from '@/components/GroupForm.vue'
import GroupIcon from '@/components/GroupIcon.vue'
import HistoryList from '@/components/HistoryList.vue'
import PlugCard from '@/components/PlugCard.vue'
import ScheduleForm from '@/components/schedules/ScheduleForm.vue'
import ScheduleList from '@/components/schedules/ScheduleList.vue'
import TimerForm from '@/components/schedules/TimerForm.vue'
import TimerList from '@/components/schedules/TimerList.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import PowerSwitch from '@/components/ui/PowerSwitch.vue'

const route = useRoute()
const router = useRouter()
const devices = useDevicesStore()
const toasts = useToastStore()

const gid = computed(() => Number(route.params.gid))

/**
 * Listvyn ger oftast inte medlemmarnas läge, så detaljerna hämtas separat
 * och listans version används bara som snabb platshållare.
 */
const detail = useAsync((signal) => api.groups.get(gid.value, { signal }), null)
const schedules = useAsync((signal) => api.groups.schedules(gid.value, { signal }), [])
const timers = useAsync((signal) => api.groups.timers(gid.value, { signal }), [])
const history = useAsync((signal) => api.groups.history(gid.value, 30, { signal }), [])

const group = computed(() => detail.data.value ?? devices.groupById.get(gid.value) ?? null)
const busy = computed(() => devices.isBusy(`group:${gid.value}`))

/**
 * Medlemmarna listas av gruppen, men läget tas från devices-storen när det
 * finns där – den uppdateras av bakgrundspollingen och av optimistiska
 * togglingar, så korten slutar inte visa gammalt läge.
 */
const members = computed<Plug[]>(() =>
  (group.value?.plugs ?? []).map((p) => devices.plugById.get(p.id) ?? p),
)

const onCount = computed(() => members.value.filter((p) => p.on === true).length)
const colorStyle = computed(() => groupColorStyle(group.value ?? { color: null }))

function loadAll() {
  void detail.run()
  void schedules.run()
  void timers.run()
  void history.run()
}

watch(gid, loadAll, { immediate: true })

const scheduleOpen = ref(false)
const timerOpen = ref(false)
const editOpen = ref(false)
const saving = ref(false)
const formError = ref<string | null>(null)

function fail(err: unknown, fallback: string) {
  toasts.error(err instanceof ApiError ? err.message : fallback)
}

async function power(action: 'on' | 'off' | 'toggle') {
  await devices.setGroupPower(gid.value, action)
  void detail.run()
}

async function createSchedule(body: ScheduleCreate) {
  saving.value = true
  try {
    await api.groups.createSchedule(gid.value, body)
    scheduleOpen.value = false
    toasts.success('Schemat sparades.')
    void schedules.run()
  } catch (err) {
    fail(err, 'Kunde inte spara schemat.')
  } finally {
    saving.value = false
  }
}

async function createTimer(body: TimerCreate) {
  saving.value = true
  try {
    await api.groups.createTimer(gid.value, body)
    timerOpen.value = false
    toasts.success('Timern startades.')
    void timers.run()
  } catch (err) {
    fail(err, 'Kunde inte starta timern.')
  } finally {
    saving.value = false
  }
}

async function saveEdits(payload: {
  name: string
  plugs: number[]
  icon: string
  color: string
  alexaName: string
}) {
  saving.value = true
  formError.value = null
  try {
    // Tomma strängar skickas med: så nollställs tidigare val på servern.
    await devices.updateGroup(gid.value, {
      name: payload.name,
      plugs: payload.plugs,
      icon: payload.icon,
      icon_color: payload.color,
      alexa_name: payload.alexaName,
    })
    editOpen.value = false
    toasts.success('Gruppen uppdaterades.')
    void detail.run()
  } catch (err) {
    // 400 (för långt) och 409 (upptaget) ska synas i formuläret, inte i en
    // notis – man ska kunna rätta Alexa-namnet och försöka igen.
    formError.value = err instanceof ApiError ? err.message : 'Kunde inte spara gruppen.'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!group.value) return
  // Permanent, men uttagen blir kvar – det står i texten.
  if (
    !window.confirm(
      `Ta bort gruppen "${group.value.name}"? Uttagen i gruppen påverkas inte och finns kvar.`,
    )
  ) {
    return
  }
  try {
    await devices.deleteGroup(gid.value)
    toasts.success('Gruppen togs bort.')
    await router.push({ name: 'groups' })
  } catch (err) {
    fail(err, 'Kunde inte ta bort gruppen.')
  }
}
</script>

<template>
  <div class="page stack">
    <template v-if="group">
      <header class="gh" :class="{ 'gh--on': group.on === true }">
        <div class="gh__badge" :style="colorStyle" aria-hidden="true">
          <GroupIcon :group="group" :size="22" />
        </div>

        <div class="gh__text">
          <h1 class="gh__name">{{ group.name }}</h1>
          <p class="gh__meta">
            {{ onCount }} av {{ members.length || group.plugCount }} uttag på
          </p>
        </div>

        <PowerSwitch
          size="lg"
          :state="group.on"
          :name="group.name"
          :busy="busy"
          :disabled="!group.plugCount"
          @toggle="power('toggle')"
        />
      </header>

      <div class="gh__buttons">
        <AppButton icon="power" :disabled="busy || !group.plugCount" @click="power('on')">
          Slå på alla
        </AppButton>
        <AppButton icon="power" :disabled="busy || !group.plugCount" @click="power('off')">
          Stäng av alla
        </AppButton>
        <AppButton icon="pencil" @click="editOpen = true">Ändra</AppButton>
        <AppButton icon="trash" variant="danger" @click="remove">Ta bort</AppButton>
      </div>

      <section class="section">
        <header class="section__head"><h2>Uttag i gruppen</h2></header>

        <div v-if="members.length" class="grid">
          <PlugCard v-for="p in members" :key="p.id" :plug="p" />
        </div>

        <EmptyState
          v-else
          icon="plug"
          title="Inga uttag i gruppen"
          hint="Lägg till uttag för att kunna styra dem tillsammans."
        >
          <AppButton @click="editOpen = true">Lägg till uttag</AppButton>
        </EmptyState>
      </section>

      <section class="section">
        <header class="section__head">
          <h2>Scheman</h2>
          <AppButton icon="plus" size="sm" @click="scheduleOpen = true">Nytt schema</AppButton>
        </header>
        <ScheduleList :schedules="schedules.data.value" @changed="schedules.run()" />
      </section>

      <section class="section">
        <header class="section__head">
          <h2>Timers</h2>
          <AppButton icon="plus" size="sm" @click="timerOpen = true">Ny timer</AppButton>
        </header>
        <TimerList :timers="timers.data.value" @changed="timers.run()" />
      </section>

      <section class="section">
        <header class="section__head"><h2>Historik</h2></header>
        <p class="section__note">Visar bara det som gjorts via gruppen.</p>
        <div class="card">
          <HistoryList :events="history.data.value" />
        </div>
      </section>

      <ScheduleForm
        :open="scheduleOpen"
        :target="group.name"
        :saving="saving"
        @close="scheduleOpen = false"
        @submit="createSchedule"
      />

      <TimerForm
        :open="timerOpen"
        :target="group.name"
        :saving="saving"
        @close="timerOpen = false"
        @submit="createTimer"
      />

      <GroupForm
        :open="editOpen"
        :plugs="devices.plugs"
        :group="group"
        :saving="saving"
        :submit-error="formError"
        @close="((editOpen = false), (formError = null))"
        @submit="saveEdits"
      />
    </template>

    <p v-else-if="detail.loading.value" class="loading">Hämtar gruppen…</p>

    <div v-else class="card missing">
      <p>Gruppen hittades inte.</p>
      <AppButton @click="router.push({ name: 'groups' })">Till alla grupper</AppButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.gh {
  @include card;

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: var(--sp-4);
}

.gh--on {
  border-color: color-mix(in oklab, var(--on) 35%, var(--border));
  background: linear-gradient(110deg, var(--on-soft), transparent 60%), var(--surface);
}

.gh__badge {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 44px;
  block-size: 44px;
  color: var(--group-color-safe, var(--text-faint));
  background: var(--surface-2);
  border-radius: var(--r-md);
}

.gh--on .gh__badge {
  color: var(--group-color-safe, var(--on));
  background: color-mix(in oklab, var(--group-color-safe, var(--on)) 16%, transparent);
}

.gh__text {
  flex: 1;
  min-width: 0;
}

.gh__name {
  @include truncate;

  font-size: 1.375rem;

  @include up(md) {
    font-size: 1.75rem;
  }
}

.gh__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.gh__buttons {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;

  > * {
    flex: 1 1 auto;
  }

  @include up(md) {
    > * {
      flex: 0 0 auto;
    }
  }
}

.section {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  flex-wrap: wrap;
}

.section__note {
  margin-top: calc(var(--sp-3) * -1 + 2px);
  font-size: 0.8125rem;
  color: var(--text-faint);
}

.card {
  @include card;

  padding: var(--sp-2) var(--sp-4);
}

.grid {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: 1fr;

  @include up(md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-6);
  color: var(--text-muted);
}

.loading {
  padding: var(--sp-6);
  text-align: center;
  color: var(--text-faint);
  font-size: 0.875rem;
}
</style>
