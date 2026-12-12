<script setup lang="ts">
/**
 * Tidsserie med en serie.
 *
 * Medvetet EN serie: två mätvärden med olika skala (t.ex. temperatur och
 * luftfuktighet) får aldrig dela plot – två y-axlar hittar på ett samband som
 * inte finns i datan. Två storheter ritas som två diagram.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@/composables/useElementSize'
import { linear, niceDomain, segments, spreadIndexes } from '@/utils/scale'
import { dateTime, shortDate, time as fmtTime } from '@/utils/format'
import type { LinePoint, SeriesVar } from './types'

const props = withDefaults(
  defineProps<{
    points: LinePoint[]
    /** Vad som plottas – används i tooltip och som aria-beskrivning. */
    label: string
    series?: SeriesVar
    format?: (v: number | null) => string
    height?: number
    /** Datum istället för klockslag på x-axeln. */
    xAsDate?: boolean
  }>(),
  {
    series: '--viz-1',
    format: (v: number | null) => (v === null ? '–' : String(Math.round(v * 10) / 10)),
    height: 220,
    xAsDate: false,
  },
)

const wrap = useTemplateRef<HTMLElement>('wrap')
const { width } = useElementSize(wrap)

/** Plats för axeltext – x-bandet ingår i höjden, så inget klipps. */
const PAD = { top: 18, right: 14, bottom: 26, left: 44 }

const plotW = computed(() => Math.max(0, width.value - PAD.left - PAD.right))
const plotH = computed(() => Math.max(0, props.height - PAD.top - PAD.bottom))

const values = computed(() =>
  props.points.map((p) => p.value).filter((v): v is number => v !== null),
)

const hasData = computed(() => values.value.length > 0)

const domain = computed(() => niceDomain(values.value, { count: 4 }))

const xAt = computed(() => {
  const n = props.points.length
  if (n <= 1) return () => PAD.left + plotW.value / 2
  return linear(0, n - 1, PAD.left, PAD.left + plotW.value)
})

const yAt = computed(() =>
  linear(domain.value.min, domain.value.max, PAD.top + plotH.value, PAD.top),
)

interface Placed {
  i: number
  x: number
  y: number
  value: number
  at: string
}

const placed = computed<Placed[]>(() =>
  props.points.flatMap((p, i) =>
    p.value === null ? [] : [{ i, x: xAt.value(i), y: yAt.value(p.value), value: p.value, at: p.at }],
  ),
)

/** Luckor bryter linjen istället för att dras rakt över. */
const paths = computed(() =>
  segments(
    props.points.map((p, i) => ({ ...p, i })),
    (p) => p.value !== null,
  ).map((run) =>
    run
      .map((p, k) => `${k === 0 ? 'M' : 'L'}${xAt.value(p.i).toFixed(2)} ${yAt.value(p.value as number).toFixed(2)}`)
      .join(' '),
  ),
)

/** Area-tvätten följer samma brytningar som linjen. */
const areas = computed(() => {
  const base = (PAD.top + plotH.value).toFixed(2)
  return segments(
    props.points.map((p, i) => ({ ...p, i })),
    (p) => p.value !== null,
  )
    .filter((run) => run.length > 1)
    .map((run) => {
      const line = run
        .map((p, k) => `${k === 0 ? 'M' : 'L'}${xAt.value(p.i).toFixed(2)} ${yAt.value(p.value as number).toFixed(2)}`)
        .join(' ')
      const x0 = xAt.value(run[0].i).toFixed(2)
      const x1 = xAt.value(run[run.length - 1].i).toFixed(2)
      return `${line} L${x1} ${base} L${x0} ${base} Z`
    })
})

const last = computed(() => placed.value.at(-1) ?? null)

/** Direktmärkning bara på extremvärdena – aldrig ett tal per punkt. */
const extremes = computed(() => {
  if (placed.value.length < 3) return []
  let min = placed.value[0]
  let max = placed.value[0]
  for (const p of placed.value) {
    if (p.value < min.value) min = p
    if (p.value > max.value) max = p
  }
  // Ligger extremen i slutet skulle den krocka med slutmarkörens label.
  const keep = [max, min].filter((p) => p !== last.value && min.value !== max.value)
  return [...new Map(keep.map((p) => [p.i, p])).values()]
})

const xTickIndexes = computed(() => {
  if (!props.points.length || plotW.value <= 0) return []
  // ~72px per etikett så de aldrig överlappar på en telefon.
  return spreadIndexes(props.points.length, Math.max(2, Math.floor(plotW.value / 72)))
})

function xLabel(i: number): string {
  const at = props.points[i]?.at
  return props.xAsDate ? shortDate(at) : fmtTime(at)
}

/* ------------------------------------------------------------ hover-lager */

const activeIndex = ref<number | null>(null)

const active = computed(() => {
  if (activeIndex.value === null) return null
  // Snäpper till närmaste punkt med värde – läsaren siktar på en tidpunkt,
  // aldrig på en 2px linje.
  let best: Placed | null = null
  let bestDist = Infinity
  for (const p of placed.value) {
    const d = Math.abs(p.i - activeIndex.value)
    if (d < bestDist) {
      bestDist = d
      best = p
    }
  }
  return best
})

function onPointer(event: PointerEvent) {
  if (!props.points.length || plotW.value <= 0) return
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const rel = event.clientX - rect.left - PAD.left
  const ratio = Math.min(1, Math.max(0, rel / plotW.value))
  activeIndex.value = Math.round(ratio * (props.points.length - 1))
}

function clear() {
  activeIndex.value = null
}

function onKey(event: KeyboardEvent) {
  if (!placed.value.length) return
  const positions = placed.value.map((p) => p.i)
  const currentPos = active.value ? positions.indexOf(active.value.i) : -1

  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }
  if (event.key in moves) {
    event.preventDefault()
    const start = currentPos === -1 ? (moves[event.key] > 0 ? -1 : positions.length) : currentPos
    const next = Math.min(positions.length - 1, Math.max(0, start + moves[event.key]))
    activeIndex.value = positions[next]
  } else if (event.key === 'Home') {
    event.preventDefault()
    activeIndex.value = positions[0]
  } else if (event.key === 'End') {
    event.preventDefault()
    activeIndex.value = positions[positions.length - 1]
  } else if (event.key === 'Escape') {
    clear()
  }
}

/** Håller tooltipen innanför kortets kanter. */
const tooltipStyle = computed(() => {
  if (!active.value || !width.value) return undefined
  const half = 78
  const x = Math.min(width.value - half, Math.max(half, active.value.x))
  return { left: `${x}px`, top: `${Math.max(0, active.value.y - 14)}px` }
})

const ariaLabel = computed(() => {
  if (!hasData.value) return `${props.label}: ingen data`
  const lo = Math.min(...values.value)
  const hi = Math.max(...values.value)
  return `${props.label}. ${props.points.length} mätpunkter, lägst ${props.format(lo)}, högst ${props.format(hi)}, senast ${props.format(last.value?.value ?? null)}.`
})
</script>

<template>
  <div ref="wrap" class="chart">
    <svg
      v-if="width > 0 && hasData"
      class="chart__svg"
      :width="width"
      :height="height"
      role="img"
      tabindex="0"
      :aria-label="ariaLabel"
      @pointermove="onPointer"
      @pointerdown="onPointer"
      @pointerleave="clear"
      @blur="clear"
      @keydown="onKey"
    >
      <!-- Hårfina, heldragna stödlinjer, ett steg från ytan. -->
      <g class="chart__grid">
        <line
          v-for="t in domain.ticks"
          :key="`g${t}`"
          :x1="PAD.left"
          :x2="PAD.left + plotW"
          :y1="yAt(t)"
          :y2="yAt(t)"
        />
      </g>

      <g class="chart__ticks">
        <text v-for="t in domain.ticks" :key="`y${t}`" :x="PAD.left - 8" :y="yAt(t) + 4">
          {{ format(t) }}
        </text>
      </g>

      <g class="chart__ticks chart__ticks--x">
        <text v-for="i in xTickIndexes" :key="`x${i}`" :x="xAt(i)" :y="height - 8">
          {{ xLabel(i) }}
        </text>
      </g>

      <g :style="{ color: `var(${series})` }">
        <path v-for="(d, k) in areas" :key="`a${k}`" class="chart__area" :d="d" />
        <path v-for="(d, k) in paths" :key="`p${k}`" class="chart__line" :d="d" />

        <!-- Slutmarkör med 2px ring i ytfärgen. -->
        <circle v-if="last" class="chart__dot" :cx="last.x" :cy="last.y" r="4.5" />
      </g>

      <g class="chart__value-labels">
        <text
          v-for="p in extremes"
          :key="`e${p.i}`"
          :x="p.x"
          :y="p.y - 10"
          :text-anchor="p.x > PAD.left + plotW - 30 ? 'end' : p.x < PAD.left + 30 ? 'start' : 'middle'"
        >
          {{ format(p.value) }}
        </text>
      </g>

      <g v-if="active" class="chart__crosshair">
        <line :x1="active.x" :x2="active.x" :y1="PAD.top" :y2="PAD.top + plotH" />
        <circle
          class="chart__dot chart__dot--active"
          :style="{ color: `var(${series})` }"
          :cx="active.x"
          :cy="active.y"
          r="5"
        />
      </g>
    </svg>

    <div v-else-if="width > 0" class="chart__empty">Ingen data för den här perioden.</div>

    <!-- Värdet leder, serienamnet följer – läsaren har serien och vill talet. -->
    <div v-if="active" class="chart__tip" :style="tooltipStyle" aria-hidden="true">
      <span class="chart__tip-value num">{{ format(active.value) }}</span>
      <span class="chart__tip-meta">
        <i class="chart__tip-key" :style="{ background: `var(${series})` }" />
        {{ label }}
      </span>
      <span class="chart__tip-time">{{ dateTime(active.at) }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.chart {
  position: relative;
  width: 100%;
}

.chart__svg {
  display: block;
  overflow: visible;
  touch-action: pan-y; /* låter sidan scrollas trots pointermove på svg:n */

  @include focus-ring(4px);
}

.chart__grid line {
  stroke: var(--viz-grid);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.chart__ticks text {
  fill: var(--viz-ink);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-anchor: end;
}

.chart__ticks--x text {
  text-anchor: middle;
}

.chart__area {
  fill: currentColor;
  opacity: 0.1; /* tvätt, aldrig ett mättat block */
}

.chart__line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.chart__dot {
  fill: currentColor;
  stroke: var(--surface);
  stroke-width: 2;
}

.chart__value-labels text {
  /* Text bär textfärg, aldrig seriefärgen. */
  fill: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.chart__crosshair line {
  stroke: var(--viz-axis);
  stroke-width: 1;
}

.chart__tip {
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

.chart__tip-value {
  font-size: 0.9375rem;
  font-weight: 650;
  color: var(--text);
}

.chart__tip-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--text-muted);
}

/* Linjenyckel, inte en fylld ruta – på tooltip-täthet är rutan för mycket ink. */
.chart__tip-key {
  width: 10px;
  height: 2px;
  border-radius: 1px;
}

.chart__tip-time {
  font-size: 0.6875rem;
  color: var(--text-faint);
}

.chart__empty {
  display: grid;
  place-items: center;
  min-height: 140px;
  color: var(--text-faint);
  font-size: 0.875rem;
}
</style>
