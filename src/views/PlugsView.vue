<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDevicesStore } from '@/stores/devices'
import { watt as fmtWatt } from '@/utils/format'
import PlugCard from '@/components/PlugCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'

const devices = useDevicesStore()

const query = ref('')
const filter = ref('alla')

const FILTERS = [
  { value: 'alla', label: 'Alla' },
  { value: 'pa', label: 'På' },
  { value: 'av', label: 'Av' },
  { value: 'offline', label: 'Offline', title: 'Uttag som inte svarar' },
]

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return devices.plugs.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q) && !(p.ip ?? '').includes(q)) return false
    if (filter.value === 'pa') return p.on === true
    if (filter.value === 'av') return p.on === false
    if (filter.value === 'offline') return p.online === false
    return true
  })
})

const measuredWatt = computed(() => {
  const measured = visible.value.filter((p) => typeof p.watt === 'number')
  return measured.length ? measured.reduce((s, p) => s + (p.watt ?? 0), 0) : null
})

async function allOff() {
  if (!window.confirm('Stänga av alla uttag som är på?')) return
  // Sekventiellt: varje anrop går ut till ett fysiskt uttag över wifi.
  for (const p of devices.plugsOn) {
    await devices.setPlugPower(p.id, 'off')
  }
}
</script>

<template>
  <div class="page stack">
    <header class="head">
      <div>
        <h1 class="head__title">Uttag</h1>
        <p class="head__sub">
          {{ devices.plugsOn.length }} av {{ devices.plugs.length }} på
          <template v-if="measuredWatt !== null">
            · <span class="num">{{ fmtWatt(measuredWatt) }}</span>
          </template>
        </p>
      </div>

      <div class="head__actions">
        <AppButton
          icon="refresh"
          size="sm"
          :loading="devices.isBusy('sync')"
          @click="devices.syncFromTuya()"
        >
          Synka
        </AppButton>
        <AppButton
          v-if="devices.plugsOn.length"
          icon="power"
          size="sm"
          variant="danger"
          @click="allOff"
        >
          Allt av
        </AppButton>
      </div>
    </header>

    <!-- Filter i EN rad ovanför innehållet de påverkar. -->
    <div class="filters">
      <label class="search">
        <AppIcon name="plug" :size="16" />
        <input v-model="query" type="search" placeholder="Sök namn eller IP" aria-label="Sök uttag" />
      </label>
      <SegmentedControl v-model="filter" :options="FILTERS" label="Filtrera uttag" />
    </div>

    <p v-if="devices.loading && !devices.loaded" class="loading">Frågar uttagen…</p>

    <div v-else-if="visible.length" class="grid">
      <PlugCard v-for="p in visible" :key="p.id" :plug="p" />
    </div>

    <EmptyState
      v-else-if="devices.plugs.length"
      icon="plug"
      title="Inget matchar"
      hint="Prova ett annat sökord eller nollställ filtret."
    >
      <AppButton @click="((query = ''), (filter = 'alla'))">Nollställ</AppButton>
    </EmptyState>

    <EmptyState
      v-else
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
  </div>
</template>

<style scoped lang="scss">
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
  flex-wrap: wrap;
}

.head__title {
  /* Mobilens topprad visar redan titeln, så rubriken döljs där. */
  @include down(lg) {
    @include visually-hidden;
  }
}

.head__sub {
  font-size: 0.875rem;
  color: var(--text-muted);
}

.head__actions {
  display: flex;
  gap: var(--sp-2);
  margin-left: auto;
}

.filters {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;
  align-items: center;
}

.search {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex: 1 1 200px;
  min-width: 0;
  padding: 0 12px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  color: var(--text-faint);

  &:focus-within {
    border-color: var(--accent);
    color: var(--accent);
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 38px;
    /* 16px hindrar iOS från att zooma in vid fokus. */
    font-size: 16px;
    color: var(--text);
    background: none;
    border: 0;
    outline: none;

    &::placeholder {
      color: var(--text-faint);
    }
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

  @include up(md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
