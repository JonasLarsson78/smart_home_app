<script setup lang="ts">
/**
 * Besked när servern inte går att nå.
 *
 * Skiljer på två fall, eftersom åtgärden är olika:
 *  - `network`: anropet kom aldrig fram (nätverk, proxy, servern är nere).
 *  - `server`: API:t svarade men kunde inte utföra något – nästan alltid
 *    databasen. Då visas API:ts eget felmeddelande, som säger mer än vi
 *    kan gissa.
 */
import { computed } from 'vue'
import { useConnectionStore } from '@/stores/connection'
import { relative } from '@/utils/format'
import AppButton from './ui/AppButton.vue'
import AppIcon from './ui/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    /** `screen` fyller sidan, `banner` är en rad ovanför innehållet. */
    variant?: 'screen' | 'banner'
    retrying?: boolean
  }>(),
  { variant: 'screen', retrying: false },
)

const emit = defineEmits<{ retry: [] }>()

const connection = useConnectionStore()

const title = computed(() =>
  connection.kind === 'server' ? 'Servern kan inte svara' : 'Kan inte nå servern',
)

const detail = computed(() => {
  if (connection.kind === 'server') {
    // API:ts eget meddelande, t.ex. "databasen svarar inte".
    return connection.lastError ?? 'Servern svarade med ett fel.'
  }
  return 'Kontrollera att servern är igång och att du har nätverk.'
})

const stale = computed(() =>
  connection.lastOkAt ? `Senaste kontakt ${relative(connection.lastOkAt)}.` : null,
)
</script>

<template>
  <div class="sd" :class="`sd--${props.variant}`" role="alert">
    <span class="sd__icon" aria-hidden="true">
      <AppIcon name="wifi-off" :size="props.variant === 'screen' ? 26 : 18" />
    </span>

    <div class="sd__text">
      <strong class="sd__title">{{ title }}</strong>
      <p class="sd__detail">{{ detail }}</p>
      <p v-if="stale" class="sd__stale">{{ stale }}</p>
    </div>

    <AppButton
      class="sd__retry"
      icon="refresh"
      :size="props.variant === 'screen' ? 'md' : 'sm'"
      :variant="props.variant === 'screen' ? 'primary' : 'secondary'"
      :loading="props.retrying"
      @click="emit('retry')"
    >
      Försök igen
    </AppButton>
  </div>
</template>

<style scoped lang="scss">
.sd {
  display: flex;
  gap: var(--sp-3);
  background: var(--danger-soft);
  border: 1px solid var(--danger);
  border-radius: var(--r-md);
}

.sd--screen {
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-inline-size: 380px;
  margin-inline: auto;
  padding: var(--sp-6) var(--sp-5);
}

.sd--banner {
  align-items: center;
  flex-wrap: wrap;
  padding: var(--sp-3);
}

.sd__icon {
  display: grid;
  place-items: center;
  flex: none;
  color: var(--danger);
}

.sd--screen .sd__icon {
  inline-size: 56px;
  block-size: 56px;
  background: var(--surface);
  border-radius: var(--r-full);
}

.sd__text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

/* Bara i banner-läget, som är en RAD. I skärmläget är föräldern en kolumn,
   där flex-basis gäller höjden och skulle sträcka ut panelen. */
.sd--banner .sd__text {
  flex: 1 1 220px;
}

.sd__title {
  font-size: 1rem;
  font-weight: 650;
}

.sd--banner .sd__title {
  font-size: 0.875rem;
}

.sd__detail {
  font-size: 0.8125rem;
  color: var(--text-muted);
  /* Felet kommer från API:t och kan vara långt; bryt hellre än klipp. */
  overflow-wrap: anywhere;
}

.sd__stale {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.sd--screen .sd__retry {
  margin-top: var(--sp-2);
}
</style>
