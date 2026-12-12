<script setup lang="ts">
/**
 * Stapeldiagram med en serie, t.ex. minuter på per dag.
 *
 * Staplarna växer alltid från noll – en avkapad baslinje överdriver
 * skillnaderna mellan dagarna.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@/composables/useElementSize'
import { linear, niceDomain } from '@/utils/scale'
import type { BarDatum, SeriesVar } from './types'

const props = withDefaults(
  defineProps<{
    data: BarDatum[]
    seriesLabel: string
    series?: SeriesVar
    format?: (v: number | null) => string
    height?: number
  }>(),
  {
    series: '--viz-1',
    format: (v: number | null) => (v === null ? '–' : String(v)),
    height: 220,
  },
)

const wrap = useTemplateRef<HTMLElement>('wrap')
const { width } = useElementSize(wrap)

const PAD = { top: 20, right: 10, bottom: 28, left: 44 }
const MAX_BAR = 24 // kapas – stapeln fyller aldrig hela bandet
const GAP = 2 // ytgap mellan grannar; det är gapet som skiljer, inte en ram

const plotW = computed(() => Math.max(0, width.value - PAD.left - PAD.right))
const plotH = computed(() => Math.max(0, props.height - PAD.top - PAD.bottom))
const baseY = computed(() => PAD.top + plotH.value)

const values = computed(() => props.data.map((d) => d.value ?? 0))
const hasData = computed(() => props.data.some((d) => d.value !== null))

const domain = computed(() => niceDomain(values.value, { count: 4, zeroBased: true }))
const yAt = computed(() => linear(domain.value.min, domain.value.max, baseY.value, PAD.top))

const band = computed(() => (props.data.length ? plotW.value / props.data.length : 0))
const barW = computed(() => Math.max(2, Math.min(MAX_BAR, band.value - GAP * 2)))

interface Bar extends BarDatum {
  i: number
  x: number
  cx: number
  y: number
  h: number
}

const bars = computed<Bar[]>(() =>
  props.data.map((d, i) => {
    const cx = PAD.left + band.value * (i + 0.5)
    const y = yAt.value(d.value ?? 0)
    return {
      ...d,
      i,
      cx,
      x: cx - barW.value / 2,
      y: Math.min(y, baseY.value),
      h: Math.abs(baseY.value - y),
    }
  }),
)

/**
 * 4px rundad datände, kvadratisk mot baslinjen. En `rect` med `rx` rundar
 * alla fyra hörn och lossar stapeln visuellt från sin baslinje.
 */
function barPath(b: Bar): string {
  const r = Math.min(4, barW.value / 2, b.h)
  const x2 = b.x + barW.value
  if (b.h <= 0.5) return `M${b.x} ${baseY.value} L${x2} ${baseY.value}`
  return [
    `M${b.x} ${baseY.value}`,
    `L${b.x} ${b.y + r}`,
    `Q${b.x} ${b.y} ${b.x + r} ${b.y}`,
    `L${x2 - r} ${b.y}`,
    `Q${x2} ${b.y} ${x2} ${b.y + r}`,
    `L${x2} ${baseY.value}`,
    'Z',
  ].join(' ')
}

/** Etikett bara på största stapeln; axeln bär resten. */
const peak = computed(() => {
  const withValue = bars.value.filter((b) => b.value !== null)
  if (withValue.length < 2) return null
  return withValue.reduce((a, b) => ((b.value ?? 0) > (a.value ?? 0) ? b : a))
})

/** Glesar ut x-etiketter när de inte får plats. */
const labelStride = computed(() => {
  if (!props.data.length || band.value <= 0) return 1
  const longest = Math.max(...props.data.map((d) => d.label.length))
  return Math.max(1, Math.ceil((longest * 7 + 8) / band.value))
})

const activeIndex = ref<number | null>(null)
const active = computed(() => (activeIndex.value === null ? null : bars.value[activeIndex.value] ?? null))

const tooltipStyle = computed(() => {
  if (!active.value || !width.value) return undefined
  const half = 70
  const x = Math.min(width.value - half, Math.max(half, active.value.cx))
  return { left: `${x}px`, top: `${Math.max(0, active.value.y - 10)}px` }
})

const ariaLabel = computed(() => {
  if (!hasData.value) return `${props.seriesLabel}: ingen data`
  return `${props.seriesLabel} per ${props.data.length} perioder. ${props.data
    .map((d) => `${d.label} ${props.format(d.value)}`)
    .join(', ')}.`
})
</script>

<template>
  <div ref="wrap" class="bars">
    <svg
      v-if="width > 0 && hasData"
      class="bars__svg"
      :width="width"
      :height="height"
      role="img"
      :aria-label="ariaLabel"
      @pointerleave="activeIndex = null"
    >
      <g class="bars__grid">
        <line
          v-for="t in domain.ticks"
          :key="`g${t}`"
          :x1="PAD.left"
          :x2="PAD.left + plotW"
          :y1="yAt(t)"
          :y2="yAt(t)"
        />
      </g>

      <g class="bars__ticks">
        <text v-for="t in domain.ticks" :key="`y${t}`" :x="PAD.left - 8" :y="yAt(t) + 4">
          {{ format(t) }}
        </text>
      </g>

      <g :style="{ color: `var(${series})` }">
        <path
          v-for="b in bars"
          :key="`b${b.i}`"
          class="bars__bar"
          :class="{ 'bars__bar--active': activeIndex === b.i, 'bars__bar--empty': b.value === null }"
          :d="barPath(b)"
        />
      </g>

      <!-- Baslinjen är hårfin och heldragen, aldrig streckad. -->
      <line class="bars__base" :x1="PAD.left" :x2="PAD.left + plotW" :y1="baseY" :y2="baseY" />

      <g class="bars__ticks bars__ticks--x">
        <text
          v-for="b in bars"
          v-show="b.i % labelStride === 0"
          :key="`x${b.i}`"
          :x="b.cx"
          :y="height - 9"
        >
          {{ b.label }}
        </text>
      </g>

      <g v-if="peak" class="bars__value">
        <text :x="peak.cx" :y="peak.y - 7">{{ format(peak.value) }}</text>
      </g>

      <!-- Träffytan är bredare än stapeln, så små staplar går att peka på. -->
      <g>
        <rect
          v-for="b in bars"
          :key="`h${b.i}`"
          class="bars__hit"
          :x="PAD.left + band * b.i"
          :y="PAD.top"
          :width="Math.max(1, band)"
          :height="plotH"
          tabindex="0"
          role="button"
          :aria-label="`${b.title ?? b.label}: ${format(b.value)}`"
          @pointerenter="activeIndex = b.i"
          @pointermove="activeIndex = b.i"
          @focus="activeIndex = b.i"
          @blur="activeIndex = null"
        />
      </g>
    </svg>

    <div v-else-if="width > 0" class="bars__empty">Ingen statistik ännu.</div>

    <div v-if="active" class="bars__tip" :style="tooltipStyle" aria-hidden="true">
      <span class="bars__tip-value num">{{ format(active.value) }}</span>
      <span class="bars__tip-meta">{{ active.title ?? active.label }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.bars {
  position: relative;
  width: 100%;
}

.bars__svg {
  display: block;
  overflow: visible;
}

.bars__grid line {
  stroke: var(--viz-grid);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.bars__base {
  stroke: var(--viz-axis);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.bars__ticks text {
  fill: var(--viz-ink);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-anchor: end;
}

.bars__ticks--x text {
  text-anchor: middle;
}

.bars__bar {
  fill: currentColor;

  @include motion-safe {
    transition: opacity 0.12s var(--ease);
  }
}

/* Den hovrade stapeln lyfter, resten dras ner – läsaren ser att den svarar. */
.bars:has(.bars__hit:hover, .bars__hit:focus-visible) .bars__bar:not(.bars__bar--active) {
  opacity: 0.45;
}

.bars__bar--empty {
  fill: none;
  stroke: var(--viz-axis);
  stroke-width: 1;
}

.bars__value text {
  fill: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
}

.bars__hit {
  fill: transparent;
  cursor: default;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
}

.bars__tip {
  position: absolute;
  z-index: 2;
  transform: translate(-50%, -100%);
  display: grid;
  gap: 1px;
  padding: var(--sp-2) var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  box-shadow: var(--shadow-md);
  pointer-events: none;
  white-space: nowrap;
}

.bars__tip-value {
  font-size: 0.9375rem;
  font-weight: 650;
  color: var(--text);
}

.bars__tip-meta {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.bars__empty {
  display: grid;
  place-items: center;
  min-height: 140px;
  color: var(--text-faint);
  font-size: 0.875rem;
}
</style>
