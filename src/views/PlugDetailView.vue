<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError, api, type ScheduleCreate, type TimerCreate } from '@/api'
import { useAsync } from '@/composables/useAsync'
import { useDevicesStore } from '@/stores/devices'
import { useToastStore } from '@/stores/toasts'
import {
  dateTime,
  milliamp as fmtMilliamp,
  minutesToDuration,
  shortWeekday,
  volt as fmtVolt,
  watt as fmtWatt,
} from '@/utils/format'
import { downsample } from '@/utils/scale'
import BarChart from '@/components/charts/BarChart.vue'
import ChartCard from '@/components/charts/ChartCard.vue'
import DataTable from '@/components/charts/DataTable.vue'
import LineChart from '@/components/charts/LineChart.vue'
import StateTimeline from '@/components/charts/StateTimeline.vue'
import StatTile from '@/components/charts/StatTile.vue'
import HistoryList from '@/components/HistoryList.vue'
import ScheduleForm from '@/components/schedules/ScheduleForm.vue'
import ScheduleList from '@/components/schedules/ScheduleList.vue'
import TimerForm from '@/components/schedules/TimerForm.vue'
import TimerList from '@/components/schedules/TimerList.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppSheet from '@/components/ui/AppSheet.vue'
import FormField from '@/components/ui/FormField.vue'
import PowerSwitch from '@/components/ui/PowerSwitch.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'

const route = useRoute()
const devices = useDevicesStore()
const toasts = useToastStore()

const plugId = computed(() => Number(route.params.id))
const plug = computed(() => devices.plugById.get(plugId.value) ?? null)
const busy = computed(() => devices.isBusy(`plug:${plugId.value}`))
const offline = computed(() => plug.value?.online === false)

/** Alla uttag mäter inte – de som gör det rapporterar watt/volt/mA. */
const measures = computed(
  () => plug.value !== null && (plug.value.watt !== null || plug.value.volt !== null),
)

/** Tidsintervall för hela Aktivitet-sektionen: tidslinjen och effekten. */
const range = ref('24')
const RANGES = [
  { value: '6', label: '6 h' },
  { value: '24', label: '24 h' },
  { value: '168', label: '7 dygn' },
]

const STATS_DAYS = 14

const statusHistory = useAsync(
  (signal) => api.plugs.statusHistory(plugId.value, Number(range.value), { signal }),
  [],
)
const stats = useAsync((signal) => api.plugs.stats(plugId.value, STATS_DAYS, { signal }), [])
const schedules = useAsync((signal) => api.plugs.schedules(plugId.value, { signal }), [])
const timers = useAsync((signal) => api.plugs.timers(plugId.value, { signal }), [])
const history = useAsync((signal) => api.plugs.history(plugId.value, 30, { signal }), [])

function loadAll() {
  void statusHistory.run()
  void stats.run()
  void schedules.run()
  void timers.run()
  void history.run()
}

watch(plugId, loadAll, { immediate: true })
watch(range, () => void statusHistory.run())

/* ------------------------------------------------------------- diagramdata */

/** Max ~180 punkter: fler än så ger ingen extra information på skärmbredden. */
const wattPoints = computed(() =>
  downsample(
    statusHistory.data.value.map((s) => ({ at: s.at, value: s.watt })),
    180,
    (p) => p.value,
    (bucket, value) => ({ at: bucket[0].at, value }),
  ),
)

const hasWatt = computed(() => wattPoints.value.some((p) => p.value !== null))

/**
 * På/av per mätpunkt finns för ALLA uttag, medan effekt bara finns för de
 * som mäter – och är noll när uttaget är av. Tidslinjen är därför det som
 * faktiskt besvarar "när var lampan på?".
 */
const statePoints = computed(() =>
  statusHistory.data.value
    .filter((s) => s.at)
    .map((s) => ({ at: s.at, on: s.on })),
)

const asDate = computed(() => Number(range.value) > 48)

const wattRows = computed(() =>
  statusHistory.data.value
    .slice()
    .reverse()
    .map((s) => ({
      at: dateTime(s.at),
      state: s.on === true ? 'På' : s.on === false ? 'Av' : 'Okänt',
      online: s.online === true ? 'Ja' : s.online === false ? 'Nej' : '–',
      watt: fmtWatt(s.watt),
    })),
)

const statBars = computed(() =>
  stats.data.value.map((d) => ({
    label: shortWeekday(d.date),
    value: d.minutesOn,
    title: `${d.date} · ${minutesToDuration(d.minutesOn)} på`,
  })),
)

const statRows = computed(() =>
  stats.data.value
    .slice()
    .reverse()
    .map((d) => ({
      date: d.date,
      on: minutesToDuration(d.minutesOn),
      online: minutesToDuration(d.minutesOnline),
    })),
)

/* --------------------------------------------------------------- åtgärder  */

const scheduleOpen = ref(false)
const timerOpen = ref(false)
const editOpen = ref(false)
const saving = ref(false)

const form = ref({ name: '', ip: '', version: '' })
const formError = ref<string | null>(null)

watch(editOpen, (open) => {
  if (!open || !plug.value) return
  form.value = {
    name: plug.value.name,
    ip: plug.value.ip ?? '',
    version: plug.value.version ?? '',
  }
  formError.value = null
})

function fail(err: unknown, fallback: string) {
  toasts.error(err instanceof ApiError ? err.message : fallback)
}

async function createSchedule(body: ScheduleCreate) {
  saving.value = true
  try {
    await api.plugs.createSchedule(plugId.value, body)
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
    await api.plugs.createTimer(plugId.value, body)
    timerOpen.value = false
    toasts.success('Timern startades.')
    void timers.run()
  } catch (err) {
    fail(err, 'Kunde inte starta timern.')
  } finally {
    saving.value = false
  }
}

async function saveEdits() {
  const name = form.value.name.trim()
  if (!name) {
    formError.value = 'Namnet kan inte vara tomt.'
    return
  }

  saving.value = true
  try {
    // Skickar bara fält som faktiskt ändrats.
    const patch: Record<string, string> = {}
    if (name !== plug.value?.name) patch.name = name
    if (form.value.ip.trim() !== (plug.value?.ip ?? '')) patch.ip = form.value.ip.trim()
    if (form.value.version.trim() !== (plug.value?.version ?? '')) {
      patch.version = form.value.version.trim()
    }

    if (Object.keys(patch).length) await devices.updatePlug(plugId.value, patch)
    editOpen.value = false
    toasts.success('Uttaget uppdaterades.')
  } catch (err) {
    formError.value = err instanceof ApiError ? err.message : 'Kunde inte spara.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="page stack">
    <template v-if="plug">
      <header class="ph" :class="{ 'ph--on': plug.on === true && !offline }">
        <div class="ph__text">
          <h1 class="ph__name">{{ plug.name }}</h1>
          <p class="ph__meta">
            <span v-if="offline" class="ph__offline">
              <AppIcon name="wifi-off" :size="14" /> Svarar inte
            </span>
            <span v-else>{{ plug.on === true ? 'På' : plug.on === false ? 'Av' : 'Okänt läge' }}</span>
            <template v-if="plug.ip">
              <span aria-hidden="true">·</span>
              <span class="num">{{ plug.ip }}</span>
            </template>
          </p>
        </div>

        <PowerSwitch
          size="lg"
          :state="offline ? null : plug.on"
          :name="plug.name"
          :busy="busy"
          @toggle="devices.setPlugPower(plug.id, 'toggle')"
        />
      </header>

      <div class="ph__buttons">
        <AppButton
          icon="power"
          :disabled="busy"
          @click="devices.setPlugPower(plug.id, 'on')"
        >
          Slå på
        </AppButton>
        <AppButton icon="power" :disabled="busy" @click="devices.setPlugPower(plug.id, 'off')">
          Stäng av
        </AppButton>
        <AppButton icon="pencil" @click="editOpen = true">Ändra</AppButton>
      </div>

      <!-- Bara uttag med mätning har dessa värden alls. -->
      <div v-if="measures" class="kpis">
        <StatTile label="Effekt" :value="fmtWatt(plug.watt)" :tone="plug.watt ? 'on' : 'muted'" />
        <StatTile label="Spänning" :value="fmtVolt(plug.volt)" tone="muted" />
        <StatTile label="Ström" :value="fmtMilliamp(plug.milliamp)" tone="muted" />
      </div>

      <p v-if="plug.error" class="ph__error" role="status">{{ plug.error }}</p>

      <!-- Filter i EN rad ovanför allt det styr. -->
      <section class="section">
        <header class="section__head">
          <h2>Aktivitet</h2>
          <SegmentedControl v-model="range" :options="RANGES" label="Tidsintervall" />
        </header>

        <ChartCard
          title="När uttaget var på"
          subtitle="Insamlad status, varje mätpunkt gäller till nästa"
          :loading="statusHistory.loading.value"
          :error="statusHistory.error.value"
        >
          <StateTimeline :points="statePoints" label="På/av" :x-as-date="asDate" />

          <template #table>
            <DataTable
              caption="Statushistorik"
              :columns="[
                { key: 'at', header: 'Tid' },
                { key: 'state', header: 'Läge' },
                { key: 'online', header: 'Online' },
              ]"
              :rows="wattRows"
            />
          </template>
        </ChartCard>

        <!-- Bara uttag med mätning har effektdata; för övriga finns inget
             att rita och ett tomt diagram vore bara brus. -->
        <ChartCard
          v-if="hasWatt"
          title="Effekt"
          subtitle="Watt, medelvärde per intervall"
          :loading="statusHistory.loading.value"
          :error="statusHistory.error.value"
        >
          <LineChart
            :points="wattPoints"
            label="Effekt"
            series="--viz-1"
            :format="fmtWatt"
            :height="230"
          />

          <template #table>
            <DataTable
              caption="Effekt över tid"
              :columns="[
                { key: 'at', header: 'Tid' },
                { key: 'state', header: 'Läge' },
                { key: 'watt', header: 'Effekt', numeric: true },
              ]"
              :rows="wattRows"
            />
          </template>
        </ChartCard>
      </section>

      <ChartCard
        title="Minuter på per dygn"
        :subtitle="`Senaste ${STATS_DAYS} dygnen`"
        :loading="stats.loading.value"
        :error="stats.error.value"
      >
        <BarChart
          :data="statBars"
          series-label="Minuter på"
          :format="(v) => (v === null ? '–' : minutesToDuration(v))"
          :height="210"
        />

        <template #table>
          <DataTable
            caption="Minuter på och online per dygn"
            :columns="[
              { key: 'date', header: 'Datum' },
              { key: 'on', header: 'På', numeric: true },
              { key: 'online', header: 'Online', numeric: true },
            ]"
            :rows="statRows"
          />
        </template>
      </ChartCard>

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
        <div class="card">
          <HistoryList :events="history.data.value" />
        </div>
      </section>

      <ScheduleForm
        :open="scheduleOpen"
        :target="plug.name"
        :saving="saving"
        @close="scheduleOpen = false"
        @submit="createSchedule"
      />

      <TimerForm
        :open="timerOpen"
        :target="plug.name"
        :saving="saving"
        @close="timerOpen = false"
        @submit="createTimer"
      />

      <AppSheet :open="editOpen" title="Ändra uttag" @close="editOpen = false">
        <form class="edit" @submit.prevent="saveEdits">
          <FormField v-slot="{ id }" label="Namn">
            <input :id="id" v-model="form.name" type="text" required />
          </FormField>
          <FormField
            v-slot="{ id, describedBy }"
            label="IP-adress"
            hint="Lämna tom för att behålla den som API:t hittat."
          >
            <input
              :id="id"
              v-model="form.ip"
              type="text"
              inputmode="decimal"
              :aria-describedby="describedBy"
            />
          </FormField>
          <FormField v-slot="{ id }" label="Protokollversion">
            <input :id="id" v-model="form.version" type="text" placeholder="3.3" />
          </FormField>
          <p v-if="formError" class="edit__error" role="alert">{{ formError }}</p>
        </form>

        <template #footer>
          <AppButton variant="ghost" @click="editOpen = false">Avbryt</AppButton>
          <AppButton variant="primary" :loading="saving" @click="saveEdits">Spara</AppButton>
        </template>
      </AppSheet>
    </template>

    <p v-else-if="devices.loading" class="loading">Hämtar uttaget…</p>

    <div v-else class="card missing">
      <p>Uttaget hittades inte.</p>
      <AppButton @click="$router.push({ name: 'plugs' })">Till alla uttag</AppButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.ph {
  @include card;

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: var(--sp-4);
}

.ph--on {
  border-color: color-mix(in oklab, var(--on) 35%, var(--border));
  background: linear-gradient(110deg, var(--on-soft), transparent 60%), var(--surface);
}

.ph__text {
  min-width: 0;
}

.ph__name {
  @include truncate;

  font-size: 1.375rem;

  @include up(md) {
    font-size: 1.75rem;
  }
}

.ph__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.ph__offline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--status-warning);
  font-weight: 550;
}

.ph__buttons {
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

.ph__error {
  padding: var(--sp-3);
  font-size: 0.8125rem;
  color: var(--danger);
  background: var(--danger-soft);
  border-radius: var(--r-sm);
}

.kpis {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: repeat(3, minmax(0, 1fr));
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
  padding: var(--sp-5) var(--sp-3);
  text-align: center;
  font-size: 0.875rem;
  color: var(--text-faint);
}

.card {
  @include card;

  padding: var(--sp-2) var(--sp-4);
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

.edit {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.edit__error {
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
