<script setup lang="ts">
/**
 * Mätare för ett värde mot ett tak, t.ex. batterinivå.
 *
 * En mätare, inte ett cirkeldiagram med två tårtbitar: spåret är ett ljusare
 * steg av fyllningens egen ramp, så läget läses över hela bredden.
 */
import { computed } from 'vue'

type Severity = 'good' | 'warning' | 'critical' | 'neutral'

const props = withDefaults(
  defineProps<{
    value: number | null
    max?: number
    severity?: Severity
    label?: string
  }>(),
  { max: 100, severity: 'neutral', label: '' },
)

const ratio = computed(() => {
  if (props.value === null || props.max <= 0) return null
  return Math.min(1, Math.max(0, props.value / props.max))
})
</script>

<template>
  <div
    class="meter"
    :class="`meter--${severity}`"
    role="meter"
    :aria-valuenow="value ?? undefined"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-label="label || undefined"
  >
    <div v-if="ratio !== null" class="meter__fill" :style="{ inlineSize: `${ratio * 100}%` }" />
  </div>
</template>

<style scoped lang="scss">
.meter {
  --meter-color: var(--accent);

  position: relative;
  block-size: 6px;
  border-radius: var(--r-full);
  /* Spåret: samma färg som fyllningen, kraftigt nedtonad. */
  background: color-mix(in oklab, var(--meter-color) 18%, var(--surface-2));
  overflow: hidden;
}

.meter--good {
  --meter-color: var(--status-good);
}

.meter--warning {
  --meter-color: var(--status-warning);
}

.meter--critical {
  --meter-color: var(--status-critical);
}

.meter__fill {
  block-size: 100%;
  border-radius: inherit;
  background: var(--meter-color);

  @include motion-safe {
    transition: inline-size 0.35s var(--ease);
  }
}
</style>
