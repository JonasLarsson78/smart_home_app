<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError, api } from '@/api'
import { useAsync } from '@/composables/useAsync'
import { batteryFill, batterySeverity, batteryText, useSensorsStore } from '@/stores/sensors'
import { useToastStore } from '@/stores/toasts'
import { celsius, dateTime, percent, relative, shortDate } from '@/utils/format'
import { downsample } from '@/utils/scale'
import ChartCard from '@/components/charts/ChartCard.vue'
import DataTable from '@/components/charts/DataTable.vue'
import LineChart from '@/components/charts/LineChart.vue'
import MeterBar from '@/components/charts/MeterBar.vue'
import StatTile from '@/components/charts/StatTile.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSheet from '@/components/ui/AppSheet.vue'
import FormField from '@/components/ui/FormField.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'

const route = useRoute()
const router = useRouter()
const sensors = useSensorsStore()
const toasts = useToastStore()

const sid = computed(() => Number(route.params.sid))
const sensor = computed(() => sensors.byId.get(sid.value) ?? null)

/** Ett intervall för hela sidan – alla diagram visar samma skiva. */
const range = ref('24')
const RANGES = [
  { value: '24', label: '24 h' },
  { value: '168', label: '7 dygn' },
  { value: '720', label: '30 dygn' },
]

const days = computed(() => Math.max(2, Math.round(Number(range.value) / 24)))

const history = useAsync(
  (signal) => api.sensors.history(sid.value, Number(range.value), { signal }),
  [],
)
const stats = useAsync((signal) => api.sensors.stats(sid.value, days.value, { signal }), [])

watch(
  [sid, range],
  () => {
    void history.run()
    void stats.run()
  },
  { immediate: true },
)

/* ------------------------------------------------------------ diagramdata  */

/** Samma nedsampling för båda serierna, så x-axlarna kan jämföras. */
function series(get: (s: { temperature: number | null; humidity: number | null }) => number | null) {
  return downsample(
    history.data.value.map((s) => ({ at: s.at, value: get(s) })),
    180,
    (p) => p.value,
    (bucket, value) => ({ at: bucket[0].at, value }),
  )
}

const tempPoints = computed(() => series((s) => s.temperature))
const humPoints = computed(() => series((s) => s.humidity))

const hasTemp = computed(() => tempPoints.value.some((p) => p.value !== null))
const hasHum = computed(() => humPoints.value.some((p) => p.value !== null))

const asDate = computed(() => Number(range.value) > 48)

const historyRows = computed(() =>
  history.data.value
    .slice()
    .reverse()
    .map((s) => ({
      at: dateTime(s.at),
      temp: celsius(s.temperature),
      hum: percent(s.humidity),
    })),
)

const statRows = computed(() =>
  stats.data.value
    .slice()
    .reverse()
    .map((d) => ({
      date: shortDate(d.date),
      tmin: celsius(d.temperature.min),
      tavg: celsius(d.temperature.avg),
      tmax: celsius(d.temperature.max),
      havg: percent(d.humidity.avg),
    })),
)

const severity = computed(() => (sensor.value ? batterySeverity(sensor.value) : 'neutral'))
const battery = computed(() => (sensor.value ? batteryText(sensor.value) : '–'))
const fill = computed(() => (sensor.value ? batteryFill(sensor.value) : null))

/* -------------------------------------------------------------- namnbyte  */

const renameOpen = ref(false)
const newName = ref('')
const saving = ref(false)
const formError = ref<string | null>(null)

watch(renameOpen, (open) => {
  if (!open) return
  newName.value = sensor.value?.name ?? ''
  formError.value = null
})

async function saveName() {
  const name = newName.value.trim()
  if (!name) {
    formError.value = 'Namnet kan inte vara tomt.'
    return
  }
  saving.value = true
  try {
    await sensors.rename(sid.value, name)
    renameOpen.value = false
    toasts.success('Sensorn fick ett nytt namn.')
  } catch (err) {
    formError.value = err instanceof ApiError ? err.message : 'Kunde inte spara.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="page stack">
    <template v-if="sensor">
      <header class="sh">
        <div class="sh__text">
          <h1 class="sh__name">{{ sensor.name }}</h1>
          <p class="sh__meta">Uppdaterad {{ relative(sensor.updatedAt) }}</p>
        </div>
        <AppButton icon="pencil" size="sm" @click="renameOpen = true">Byt namn</AppButton>
      </header>

      <div class="kpis">
        <StatTile label="Temperatur" :value="celsius(sensor.temperature)" />
        <StatTile label="Luftfuktighet" :value="percent(sensor.humidity)" />
        <!-- API:t ger en nivå, inte procent, så rutan visar nivån i ord. -->
        <StatTile label="Batteri" :value="battery">
          <template #foot>
            <MeterBar
              class="kpis__meter"
              :value="fill"
              :severity="severity"
              :label="`Batteri ${sensor.name}: ${battery}`"
            />
          </template>
        </StatTile>
      </div>

      <!-- Ett filter, en rad, ovanför allt det styr. -->
      <div class="filters">
        <SegmentedControl v-model="range" :options="RANGES" label="Tidsintervall" />
        <span class="filters__note">Gäller båda diagrammen och tabellen.</span>
      </div>

      <!-- Temperatur och fukt i separata diagram: två y-skalor i samma plot
           skulle antyda ett samband som inte finns i datan. -->
      <ChartCard
        title="Temperatur"
        subtitle="Grader Celsius"
        :loading="history.loading.value"
        :error="history.error.value"
      >
        <LineChart
          v-if="hasTemp"
          :points="tempPoints"
          label="Temperatur"
          series="--viz-2"
          :format="celsius"
          :x-as-date="asDate"
        />
        <p v-else class="note">Ingen temperaturdata för perioden.</p>

        <template #table>
          <DataTable
            caption="Mätvärden över tid"
            :columns="[
              { key: 'at', header: 'Tid' },
              { key: 'temp', header: 'Temp', numeric: true },
              { key: 'hum', header: 'Fukt', numeric: true },
            ]"
            :rows="historyRows"
          />
        </template>
      </ChartCard>

      <ChartCard
        title="Luftfuktighet"
        subtitle="Relativ fuktighet i procent"
        :loading="history.loading.value"
        :error="history.error.value"
      >
        <LineChart
          v-if="hasHum"
          :points="humPoints"
          label="Luftfuktighet"
          series="--viz-1"
          :format="percent"
          :x-as-date="asDate"
        />
        <p v-else class="note">Ingen fuktdata för perioden.</p>

        <template #table>
          <DataTable
            caption="Mätvärden över tid"
            :columns="[
              { key: 'at', header: 'Tid' },
              { key: 'hum', header: 'Fukt', numeric: true },
              { key: 'temp', header: 'Temp', numeric: true },
            ]"
            :rows="historyRows"
          />
        </template>
      </ChartCard>

      <!-- Fem mätvärden per dygn som alla bär mening – det är en tabell,
           inte ett diagram, så kortet har ingen diagram/tabell-växling. -->
      <ChartCard
        title="Per dygn"
        :subtitle="`Lägsta, medel och högsta – ${days} dygn`"
        :loading="stats.loading.value"
        :error="stats.error.value"
        :has-table="false"
      >
        <div class="scroll">
          <DataTable
            caption="Statistik per dygn"
            :columns="[
              { key: 'date', header: 'Datum' },
              { key: 'tmin', header: 'Min', numeric: true },
              { key: 'tavg', header: 'Medel', numeric: true },
              { key: 'tmax', header: 'Max', numeric: true },
              { key: 'havg', header: 'Fukt medel', numeric: true },
            ]"
            :rows="statRows"
          />
        </div>
      </ChartCard>

      <AppSheet :open="renameOpen" title="Byt namn på sensorn" @close="renameOpen = false">
        <form @submit.prevent="saveName">
          <FormField
            v-slot="{ id, describedBy }"
            label="Namn"
            hint="Namnet behålls även om du byter namn i Tuya-appen."
          >
            <input :id="id" v-model="newName" type="text" required :aria-describedby="describedBy" />
          </FormField>
          <p v-if="formError" class="note note--error" role="alert">{{ formError }}</p>
        </form>

        <template #footer>
          <AppButton variant="ghost" @click="renameOpen = false">Avbryt</AppButton>
          <AppButton variant="primary" :loading="saving" @click="saveName">Spara</AppButton>
        </template>
      </AppSheet>
    </template>

    <p v-else-if="sensors.loading" class="note">Hämtar sensorn…</p>

    <div v-else class="missing">
      <p>Sensorn hittades inte.</p>
      <AppButton @click="router.push({ name: 'sensors' })">Till alla sensorer</AppButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.sh {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
}

.sh__name {
  @include truncate;

  font-size: 1.375rem;

  @include up(md) {
    font-size: 1.75rem;
  }
}

.sh__meta {
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.kpis {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.kpis__meter {
  width: 100%;
}

.filters {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  flex-wrap: wrap;
}

.filters__note {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.scroll {
  @include scroll-x;

  max-height: 340px;
  overflow-y: auto;
}

.note {
  padding: var(--sp-5) var(--sp-3);
  text-align: center;
  font-size: 0.875rem;
  color: var(--text-faint);
}

.note--error {
  padding: var(--sp-2) 0 0;
  text-align: left;
  color: var(--danger);
}

.missing {
  @include card;

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-6);
  color: var(--text-muted);
}
</style>
