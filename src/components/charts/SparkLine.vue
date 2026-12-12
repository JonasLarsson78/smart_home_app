<script setup lang="ts">
/**
 * Trendlinje för stat-rutor. Ingen axel, ingen tooltip – siffran intill är
 * huvudbudskapet och sparklinen bara formen på vägen dit.
 */
import { computed } from 'vue'
import { linear } from '@/utils/scale'

const props = withDefaults(
  defineProps<{
    values: Array<number | null>
    width?: number
    height?: number
    /** Beskrivning för skärmläsare; utan den döljs grafen. */
    label?: string
  }>(),
  { width: 72, height: 24, label: '' },
)

const STROKE = 1.5
const points = computed(() => props.values.slice(-12))

const geometry = computed(() => {
  const vals = points.value
  const finite = vals.filter((v): v is number => v !== null && Number.isFinite(v))
  if (finite.length < 2) return null

  const lo = Math.min(...finite)
  const hi = Math.max(...finite)
  const pad = STROKE / 2 + 1.5
  const x = linear(0, vals.length - 1, pad, props.width - pad)
  // Platt serie ritas som en mittlinje istället för att klistras mot kanten.
  const y = lo === hi
    ? () => props.height / 2
    : linear(lo, hi, props.height - pad, pad)

  const placed = vals.flatMap((v, i) => (v === null ? [] : [{ x: x(i), y: y(v) }]))
  if (placed.length < 2) return null

  return {
    path: placed.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' '),
    head: placed[placed.length - 1],
    /** Sista segmentet markeras som "nu". */
    tail: `M${placed[placed.length - 2].x.toFixed(2)} ${placed[placed.length - 2].y.toFixed(2)} L${placed[placed.length - 1].x.toFixed(2)} ${placed[placed.length - 1].y.toFixed(2)}`,
  }
})
</script>

<template>
  <svg
    v-if="geometry"
    class="spark"
    :width="width"
    :height="height"
    :role="label ? 'img' : 'presentation'"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <path class="spark__context" :d="geometry.path" />
    <path class="spark__now" :d="geometry.tail" />
    <circle class="spark__head" :cx="geometry.head.x" :cy="geometry.head.y" r="2" />
  </svg>
</template>

<style scoped lang="scss">
.spark {
  display: block;
  overflow: visible;
}

.spark__context {
  fill: none;
  stroke: var(--viz-deemph);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.spark__now {
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.5;
  stroke-linecap: round;
}

.spark__head {
  fill: var(--accent);
}
</style>
