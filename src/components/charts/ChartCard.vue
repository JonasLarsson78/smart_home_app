<script setup lang="ts">
/**
 * Ram runt ett diagram: rubrik, tillstånd och en tabellvy.
 *
 * Tabellen är inte en extrafunktion – den är den tillgängliga vägen till
 * samma värden för den som inte kan hovra eller urskilja färger. Filter bor
 * INTE här utan i en rad ovanför alla diagram, så siffrorna alltid hör ihop.
 */
import { ref } from 'vue'

defineProps<{
  title: string
  subtitle?: string
  loading?: boolean
  error?: string | null
  /** Sätt false när det inte finns någon tabell att visa. */
  hasTable?: boolean
}>()

const showTable = ref(false)
</script>

<template>
  <section class="cc">
    <header class="cc__head">
      <div class="cc__titles">
        <h3 class="cc__title">{{ title }}</h3>
        <p v-if="subtitle" class="cc__sub">{{ subtitle }}</p>
      </div>

      <div class="cc__actions">
        <slot name="actions" />
        <button
          v-if="hasTable !== false"
          type="button"
          class="cc__toggle"
          :aria-pressed="showTable"
          @click="showTable = !showTable"
        >
          {{ showTable ? 'Visa diagram' : 'Visa tabell' }}
        </button>
      </div>
    </header>

    <p v-if="error" class="cc__error" role="status">{{ error }}</p>

    <!-- Under omhämtning behålls föregående rendering nedtonad: ingen
         skelettblinkning och inget layouthopp. -->
    <div class="cc__body" :class="{ 'cc__body--stale': loading }">
      <div v-if="showTable" class="cc__table">
        <slot name="table" />
      </div>
      <slot v-else />
    </div>
  </section>
</template>

<style scoped lang="scss">
.cc {
  @include card;

  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-4);
  min-width: 0;

  @include up(md) {
    padding: var(--sp-5);
  }
}

.cc__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
  flex-wrap: wrap;
}

.cc__titles {
  min-width: 0;
}

.cc__title {
  font-size: 0.9375rem;
  font-weight: 600;
}

.cc__sub {
  margin-top: 2px;
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.cc__actions {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.cc__toggle {
  @include focus-ring;

  padding: 6px 10px;
  font-size: 0.75rem;
  color: var(--text-muted);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-full);

  &:hover {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.cc__error {
  padding: var(--sp-2) var(--sp-3);
  font-size: 0.8125rem;
  color: var(--danger);
  background: var(--danger-soft);
  border-radius: var(--r-sm);
}

.cc__body {
  min-width: 0;

  @include motion-safe {
    transition: opacity 0.15s var(--ease);
  }
}

.cc__body--stale {
  opacity: 0.55;
}

.cc__table {
  @include scroll-x;

  max-height: 300px;
  overflow-y: auto;
}
</style>
