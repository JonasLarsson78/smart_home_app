<script setup lang="ts">
import { computed } from 'vue'
import { batteryText, useSensorsStore } from '@/stores/sensors'
import { celsius } from '@/utils/format'
import SensorCard from '@/components/SensorCard.vue'
import StatTile from '@/components/charts/StatTile.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const sensors = useSensorsStore()

const temps = computed(() =>
  sensors.items.map((s) => s.temperature).filter((t): t is number => t !== null),
)

const coldest = computed(() =>
  sensors.items
    .filter((s) => s.temperature !== null)
    .reduce(
      (a, b) => (a === null || (b.temperature ?? 0) < (a.temperature ?? 0) ? b : a),
      null as (typeof sensors.items)[number] | null,
    ),
)

const warmest = computed(() =>
  sensors.items
    .filter((s) => s.temperature !== null)
    .reduce(
      (a, b) => (a === null || (b.temperature ?? 0) > (a.temperature ?? 0) ? b : a),
      null as (typeof sensors.items)[number] | null,
    ),
)
</script>

<template>
  <div class="page stack">
    <header class="head">
      <div>
        <h1 class="head__title">Sensorer</h1>
        <p class="head__sub">{{ sensors.items.length }} sensorer rapporterar</p>
      </div>
    </header>

    <!-- Lågt batteri är en status: färg + ikon + text, aldrig färg ensam. -->
    <p v-if="sensors.lowBattery.length" class="warn" role="status">
      <AppIcon name="battery" :size="17" />
      <span>
        {{ sensors.lowBattery.length }}
        {{ sensors.lowBattery.length === 1 ? 'sensor' : 'sensorer' }}
        har lågt batteri:
        {{ sensors.lowBattery.map((s) => `${s.name} (${batteryText(s)})`).join(', ') }}
      </span>
    </p>

    <div v-if="temps.length" class="kpis">
      <StatTile
        label="Medeltemperatur"
        :value="celsius(sensors.indoorAverage)"
        :unit="temps.length > 1 ? `över ${temps.length} sensorer` : ''"
      />
      <StatTile
        label="Varmast"
        :value="celsius(warmest?.temperature ?? null)"
        :unit="warmest?.name ?? ''"
      />
      <StatTile
        label="Kallast"
        :value="celsius(coldest?.temperature ?? null)"
        :unit="coldest?.name ?? ''"
      />
    </div>

    <p v-if="sensors.loading && !sensors.loaded" class="loading">Hämtar sensorer…</p>

    <div v-else-if="sensors.items.length" class="grid">
      <SensorCard v-for="s in sensors.items" :key="s.id" :sensor="s" />
    </div>

    <EmptyState
      v-else
      icon="thermometer"
      title="Inga sensorer hittades"
      hint="Sensorer dyker upp här när API:t har läst in dem från Tuya-appen."
    />
  </div>
</template>

<style scoped lang="scss">
.head__title {
  @include down(lg) {
    @include visually-hidden;
  }
}

.head__sub {
  font-size: 0.875rem;
  color: var(--text-muted);
}

.warn {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  background: var(--warn-soft);
  border: 1px solid color-mix(in oklab, var(--status-warning) 45%, transparent);
  border-radius: var(--r-md);

  svg {
    color: var(--status-warning);
    margin-block-start: 1px;
  }
}

.kpis {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: 1fr;

  @include up(sm) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.loading {
  padding: var(--sp-6);
  text-align: center;
  color: var(--text-faint);
  font-size: 0.875rem;
}

.grid {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: 1fr;

  @include up(sm) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include up(lg) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
