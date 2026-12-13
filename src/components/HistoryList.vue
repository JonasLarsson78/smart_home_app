<script setup lang="ts">
import type { HistoryEvent } from '@/api'
import { dateTime, relative } from '@/utils/format'
import AppIcon from './ui/AppIcon.vue'
import type { IconName } from './ui/icons'
import EmptyState from './ui/EmptyState.vue'

const props = defineProps<{ events: HistoryEvent[] }>()

/** Åtgärdsnamnen kommer från API:t, så okända värden måste falla tillbaka. */
function label(action: string): string {
  const a = action.toLowerCase()
  if (a.includes('on') || a.includes('pa')) return 'Slogs på'
  if (a.includes('off') || a.includes('av')) return 'Stängdes av'
  if (a.includes('toggle')) return 'Växlades'
  return action
}

function icon(action: string): IconName {
  const a = action.toLowerCase()
  if (a.includes('toggle')) return 'refresh'
  return 'power'
}

/** Råa `source`-värden från API:t i läsbar form. */
const SOURCE_LABELS: Record<string, string> = {
  alexa: 'Alexa',
  api: 'Appen',
  app: 'Appen',
  schedule: 'Schema',
  timer: 'Timer',
  group: 'Grupp',
  grupp: 'Grupp',
  system: 'System',
}

function sourceLabel(source: string): string {
  // Okända källor visas som de är – bättre än att dölja dem.
  return SOURCE_LABELS[source.toLowerCase()] ?? source
}

function tone(e: HistoryEvent): string {
  if (e.success === false) return 'bad'
  const a = e.action.toLowerCase()
  if (a.includes('on') && !a.includes('off')) return 'on'
  return 'neutral'
}
</script>

<template>
  <EmptyState
    v-if="!props.events.length"
    icon="history"
    title="Ingen historik"
    hint="Händelser loggas när uttaget styrs via appen, ett schema eller en timer."
  />

  <ol v-else class="hl">
    <li v-for="(e, i) in props.events" :key="e.id ?? i" class="hl__item">
      <span class="hl__dot" :class="`hl__dot--${tone(e)}`" aria-hidden="true">
        <AppIcon :name="icon(e.action)" :size="13" />
      </span>

      <span class="hl__body">
        <span class="hl__line">
          <strong>{{ label(e.action) }}</strong>
          <span
            v-if="e.source"
            class="hl__source"
            :class="{ 'hl__source--alexa': e.source.toLowerCase() === 'alexa' }"
          >
            {{ sourceLabel(e.source) }}
          </span>
          <span v-if="e.success === false" class="hl__failed">misslyckades</span>
        </span>
        <span v-if="e.detail" class="hl__detail">{{ e.detail }}</span>
      </span>

      <time class="hl__time" :datetime="e.at ?? undefined" :title="dateTime(e.at)">
        {{ relative(e.at) }}
      </time>
    </li>
  </ol>
</template>

<style scoped lang="scss">
.hl {
  display: flex;
  flex-direction: column;
  list-style: none;
  padding: 0;
}

.hl__item {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  padding: var(--sp-3) 0;
  border-bottom: 1px solid var(--border);

  &:last-child {
    border-bottom: 0;
  }
}

.hl__dot {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 26px;
  block-size: 26px;
  color: var(--text-faint);
  background: var(--surface-2);
  border-radius: var(--r-full);
}

.hl__dot--on {
  color: var(--on);
  background: var(--on-soft);
}

.hl__dot--bad {
  color: var(--danger);
  background: var(--danger-soft);
}

.hl__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.hl__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
}

.hl__source {
  padding: 1px 7px;
  font-size: 0.6875rem;
  color: var(--text-muted);
  background: var(--surface-2);
  border-radius: var(--r-full);
}

/* Alexa får en egen ton så röststyrda händelser går att skilja ut i listan. */
.hl__source--alexa {
  color: var(--accent);
  background: var(--accent-soft);
}

.hl__failed {
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--danger);
}

.hl__detail {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.hl__time {
  flex: none;
  font-size: 0.75rem;
  color: var(--text-faint);
  white-space: nowrap;
}
</style>
