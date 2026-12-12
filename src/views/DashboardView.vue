<script setup lang="ts">
import { computed } from 'vue'
import { useDevicesStore } from '@/stores/devices'
import { useSensorsStore } from '@/stores/sensors'
import { celsius, relative, watt as fmtWatt } from '@/utils/format'
import GroupCard from '@/components/GroupCard.vue'
import PlugCard from '@/components/PlugCard.vue'
import StatTile from '@/components/charts/StatTile.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const devices = useDevicesStore()
const sensors = useSensorsStore()

const onCount = computed(() => devices.plugsOn.length)
const total = computed(() => devices.plugs.length)

/**
 * Hero-siffran: effekten om något uttag mäter, annars hur många som är på.
 * Exakt en hero per vy – resten är nyckeltal i raden under.
 */
const hero = computed(() =>
  devices.totalWatt !== null
    ? { value: fmtWatt(devices.totalWatt), caption: 'förbrukas just nu' }
    : { value: `${onCount.value}`, caption: total.value ? `av ${total.value} uttag är på` : 'uttag' },
)

const lowBattery = computed(() => sensors.lowBattery)

/** Uttag som är på just nu – det man oftast vill åt för att släcka. */
const activePlugs = computed(() => devices.plugsOn)

const firstLoad = computed(() => devices.loading && !devices.loaded)
</script>

<template>
  <div class="page stack">
    <section class="hero">
      <div class="hero__main">
        <p class="hero__value">{{ hero.value }}</p>
        <p class="hero__caption">{{ hero.caption }}</p>
      </div>
      <p v-if="devices.lastUpdated" class="hero__stamp">
        Uppdaterad {{ relative(devices.lastUpdated) }}
      </p>
    </section>

    <div class="kpis">
      <StatTile
        label="Uttag på"
        :value="`${onCount}`"
        :unit="total ? `av ${total}` : ''"
        :tone="onCount > 0 ? 'on' : 'default'"
      />
      <StatTile
        label="Grupper"
        :value="`${devices.groups.filter((g) => g.on === true).length}`"
        :unit="devices.groups.length ? `av ${devices.groups.length} på` : ''"
      />
      <StatTile
        label="Inomhus"
        :value="celsius(sensors.indoorAverage)"
        :unit="sensors.items.length > 1 ? 'i snitt' : ''"
      />
      <StatTile
        label="Behöver åtgärd"
        :value="`${devices.offlinePlugs.length + lowBattery.length}`"
        :tone="devices.offlinePlugs.length + lowBattery.length > 0 ? 'default' : 'muted'"
      >
        <template #foot>
          <span v-if="devices.offlinePlugs.length">{{ devices.offlinePlugs.length }} offline</span>
          <span v-if="lowBattery.length">{{ lowBattery.length }} lågt batteri</span>
          <span v-if="!devices.offlinePlugs.length && !lowBattery.length">Allt ser bra ut</span>
        </template>
      </StatTile>
    </div>

    <section v-if="devices.groups.length" class="block">
      <header class="block__head">
        <h2>Grupper</h2>
        <RouterLink class="block__more" :to="{ name: 'groups' }">
          Alla grupper <AppIcon name="chevron-right" :size="15" />
        </RouterLink>
      </header>
      <div class="grid grid--groups">
        <GroupCard v-for="g in devices.groups.slice(0, 6)" :key="g.id" :group="g" />
      </div>
    </section>

    <section class="block">
      <header class="block__head">
        <h2>{{ activePlugs.length ? 'På just nu' : 'Uttag' }}</h2>
        <RouterLink class="block__more" :to="{ name: 'plugs' }">
          Alla uttag <AppIcon name="chevron-right" :size="15" />
        </RouterLink>
      </header>

      <p v-if="firstLoad" class="block__loading">Frågar uttagen…</p>

      <div v-else-if="activePlugs.length" class="grid">
        <PlugCard v-for="p in activePlugs" :key="p.id" :plug="p" />
      </div>

      <EmptyState
        v-else-if="total"
        icon="power"
        title="Allt är avstängt"
        hint="Inget uttag är på just nu."
      >
        <AppButton @click="$router.push({ name: 'plugs' })">Visa alla uttag</AppButton>
      </EmptyState>

      <EmptyState
        v-else-if="!devices.loading"
        icon="plug"
        title="Inga uttag hittades"
        hint="Hämta uttagen från Tuya-appen för att komma igång."
      >
        <AppButton
          variant="primary"
          icon="refresh"
          :loading="devices.isBusy('sync')"
          @click="devices.syncFromTuya()"
        >
          Hämta uttag
        </AppButton>
      </EmptyState>
    </section>
  </div>
</template>

<style scoped lang="scss">
.hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--sp-4);
  flex-wrap: wrap;
}

.hero__value {
  /* Hero-siffra: minst 48px, samma sans som allt annat. */
  font-size: 3rem;
  font-weight: 680;
  letter-spacing: -0.035em;
  line-height: 1;

  @include up(md) {
    font-size: 3.5rem;
  }
}

.hero__caption {
  margin-top: 4px;
  font-size: 0.9375rem;
  color: var(--text-muted);
}

.hero__stamp {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.kpis {
  display: grid;
  gap: var(--sp-3);
  /* Två i bredd på telefon, fyra på desktop – aldrig en enda lång kolumn. */
  grid-template-columns: repeat(2, minmax(0, 1fr));

  @include up(lg) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.block__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-3);
}

.block__more {
  @include focus-ring;

  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.8125rem;
  font-weight: 550;
  border-radius: var(--r-xs);

  &:hover {
    text-decoration: none;
    color: var(--accent-hover);
  }
}

.block__loading {
  padding: var(--sp-5);
  text-align: center;
  color: var(--text-faint);
  font-size: 0.875rem;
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

.grid--groups {
  grid-template-columns: repeat(2, minmax(0, 1fr));

  @include up(md) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
