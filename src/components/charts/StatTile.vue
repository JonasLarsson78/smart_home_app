<script setup lang="ts">
/**
 * Enskilt nyckeltal. Ett värde är inget diagram – ett stapeldiagram med en
 * stapel säger mindre än talet självt.
 */
import { computed } from 'vue'
import SparkLine from './SparkLine.vue'

const props = withDefaults(
  defineProps<{
    label: string
    value: string
    /** Enhet eller kort kvalificerare efter värdet. */
    unit?: string
    /** Signerad förändring, t.ex. "+2,1". */
    delta?: string | null
    /** Hur en ökning ska tolkas. 'none' = neutral färg. */
    deltaMeans?: 'up-good' | 'up-bad' | 'none'
    trend?: Array<number | null>
    trendLabel?: string
    /** Färgar värdet i statusfärg. Används bara när talet ÄR ett tillstånd. */
    tone?: 'default' | 'on' | 'muted'
  }>(),
  { unit: '', delta: null, deltaMeans: 'none', trend: () => [], trendLabel: '', tone: 'default' },
)

const deltaTone = computed(() => {
  if (!props.delta || props.deltaMeans === 'none') return 'neutral'
  const rising = !props.delta.trimStart().startsWith('-')
  const good = props.deltaMeans === 'up-good' ? rising : !rising
  return good ? 'good' : 'bad'
})
</script>

<template>
  <div class="tile">
    <span class="tile__label">{{ label }}</span>

    <span class="tile__row">
      <!-- Proportionella siffror: tabular-nums gör stora tal glesa. -->
      <span class="tile__value" :class="`tile__value--${tone}`">{{ value }}</span>
      <span v-if="unit" class="tile__unit">{{ unit }}</span>
    </span>

    <span class="tile__foot">
      <span v-if="delta" class="tile__delta" :class="`tile__delta--${deltaTone}`">{{ delta }}</span>
      <SparkLine v-if="trend.length > 2" :values="trend" :label="trendLabel" />
      <slot name="foot" />
    </span>
  </div>
</template>

<style scoped lang="scss">
.tile {
  @include card;

  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--sp-4);
  min-width: 0;
}

.tile__label {
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.tile__row {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}

.tile__value {
  font-size: 1.625rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.15;

  @include up(md) {
    font-size: 1.875rem;
  }
}

.tile__value--on {
  color: var(--on);
}

.tile__value--muted {
  color: var(--text-muted);
}

.tile__unit {
  font-size: 0.875rem;
  color: var(--text-muted);
}

.tile__foot {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  min-height: 24px;
  margin-top: 2px;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.tile__delta {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.tile__delta--good {
  color: var(--status-good);
}

.tile__delta--bad {
  color: var(--status-critical);
}
</style>
