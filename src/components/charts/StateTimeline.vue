<script setup lang="ts">
/**
 * Tidslinje för ett binärt tillstånd (på/av) över en period.
 *
 * Formen är ett band, inte en linje med y = 0/1: tillståndet har ingen
 * storlek att läsa av, bara varaktighet. Bandet visar direkt *när* och *hur
 * länge* – vilket en stegkurva mellan två värden gör sämre.
 *
 * Mätpunkterna kommer oregelbundet, så varje punkt gäller fram till nästa.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@/composables/useElementSize'
import { dateTime, minutesToDuration, time as fmtTime } from '@/utils/format'
import { spreadIndexes } from '@/utils/scale'
import type { StatePoint } from './types'

const props = withDefaults(
  defineProps<{
    points: StatePoint[]
    label: string
    /** Datum istället för klockslag på tidsaxeln. */
    xAsDate?: boolean
  }>(),
  { xAsDate: false },
)

const wrap = useTemplateRef<HTMLElement>('wrap')
const { width } = useElementSize(wrap)

const BAND_H = 34
const AXIS_H = 22
const HEIGHT = BAND_H + AXIS_H

interface Span {
  on: boolean | null
  from: number
  to: number
  x: number
  w: number
  minutes: number
}

/** Tidsfönstret som faktiskt täcks av mätpunkterna. */
const bounds = computed(() => {
  const times = props.points
    .map((p) => new Date(p.at).getTime())
    .filter((t) => Number.isFinite(t))
  if (times.length < 2) return null
  return { start: Math.min(...times), end: Math.max(...times) }
})

const spans = computed<Span[]>(() => {
  const b = bounds.value
  if (!b || width.value <= 0) return []

  const span = b.end - b.start
  if (span <= 0) return []

  const sorted = props.points
    .map((p) => ({ on: p.on, t: new Date(p.at).getTime() }))
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b2) => a.t - b2.t)

  const out: Span[] = []
  for (let i = 0; i < sorted.length; i++) {
    const from = sorted[i].t
    // Sista punkten gäller fram till fönstrets slut.
    const to = i + 1 < sorted.length ? sorted[i + 1].t : b.end
    if (to <= from) continue

    const last = out.at(-1)
    // Slår ihop intilliggande perioder med samma tillstånd till ett block,
    // annars blir bandet hundratals osynliga skivor.
    if (last && last.on === sorted[i].on) {
      last.to = to
    } else {
      out.push({ on: sorted[i].on, from, to, x: 0, w: 0, minutes: 0 })
    }
  }

  return out.map((s) => ({
    ...s,
    x: ((s.from - b.start) / span) * width.value,
    w: Math.max(1, ((s.to - s.from) / span) * width.value),
    minutes: (s.to - s.from) / 60000,
  }))
})

const onSpans = computed(() => spans.value.filter((s) => s.on === true))

const totalOnMinutes = computed(() =>
  onSpans.value.reduce((sum, s) => sum + s.minutes, 0),
)

const ticks = computed(() => {
  const b = bounds.value
  if (!b || width.value <= 0) return []
  const count = Math.max(2, Math.floor(width.value / 76))
  return spreadIndexes(count, count).map((i) => {
    const t = b.start + ((b.end - b.start) * i) / (count - 1)
    return { x: (i / (count - 1)) * width.value, t }
  })
})

function tickLabel(t: number): string {
  return props.xAsDate
    ? new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' })
    : fmtTime(new Date(t))
}

const activeIndex = ref<number | null>(null)
const active = computed(() =>
  activeIndex.value === null ? null : (spans.value[activeIndex.value] ?? null),
)

const tooltipStyle = computed(() => {
  if (!active.value || !width.value) return undefined
  const half = 90
  const centre = active.value.x + active.value.w / 2
  return { left: `${Math.min(width.value - half, Math.max(half, centre))}px` }
})

const summary = computed(() => {
  if (!spans.value.length) return `${props.label}: ingen data`
  return `${props.label}. Totalt ${minutesToDuration(totalOnMinutes.value)} på, fördelat över ${onSpans.value.length} perioder.`
})
</script>

<template>
  <div ref="wrap" class="tl">
    <template v-if="width > 0 && spans.length">
      <p class="tl__summary">
        <!-- Direktmärkning av det enda talet som räknas; bandet visar när. -->
        <strong>{{ minutesToDuration(totalOnMinutes) }}</strong>
        på under perioden, i {{ onSpans.length }}
        {{ onSpans.length === 1 ? 'period' : 'perioder' }}
      </p>

      <svg
        class="tl__svg"
        :width="width"
        :height="HEIGHT"
        role="img"
        :aria-label="summary"
        @pointerleave="activeIndex = null"
      >
        <!-- Spåret: "av" är frånvaro av fyllning, inte en egen färg. -->
        <rect class="tl__track" x="0" y="0" :width="width" :height="BAND_H" rx="6" />

        <g>
          <rect
            v-for="(s, i) in spans"
            v-show="s.on !== false"
            :key="`s${i}`"
            class="tl__span"
            :class="{ 'tl__span--unknown': s.on === null, 'tl__span--active': activeIndex === i }"
            :x="s.x"
            y="0"
            :width="s.w"
            :height="BAND_H"
            rx="3"
          />
        </g>

        <g class="tl__ticks">
          <text v-for="(t, i) in ticks" :key="`t${i}`" :x="t.x" :y="HEIGHT - 6">
            {{ tickLabel(t.t) }}
          </text>
        </g>

        <!-- Träffytor över alla perioder, även de korta. -->
        <g>
          <rect
            v-for="(s, i) in spans"
            :key="`h${i}`"
            class="tl__hit"
            :x="s.x"
            y="0"
            :width="s.w"
            :height="BAND_H"
            tabindex="0"
            role="button"
            :aria-label="`${s.on === true ? 'På' : s.on === false ? 'Av' : 'Okänt'} i ${minutesToDuration(s.minutes)} från ${dateTime(new Date(s.from).toISOString())}`"
            @pointerenter="activeIndex = i"
            @focus="activeIndex = i"
            @blur="activeIndex = null"
          />
        </g>
      </svg>

      <p class="tl__legend">
        <span class="tl__key tl__key--on" aria-hidden="true" /> På
        <span class="tl__key tl__key--off" aria-hidden="true" /> Av
      </p>
    </template>

    <p v-else-if="width > 0" class="tl__empty">
      Ingen insamlad status för perioden ännu.
    </p>

    <div v-if="active" class="tl__tip" :style="tooltipStyle" aria-hidden="true">
      <span class="tl__tip-value">{{ minutesToDuration(active.minutes) }}</span>
      <span class="tl__tip-meta">
        {{ active.on === true ? 'På' : active.on === false ? 'Av' : 'Okänt' }}
      </span>
      <span class="tl__tip-time">{{ dateTime(new Date(active.from).toISOString()) }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.tl {
  position: relative;
  width: 100%;
}

.tl__summary {
  margin-bottom: var(--sp-3);
  font-size: 0.875rem;
  color: var(--text-muted);

  strong {
    font-size: 1.125rem;
    font-weight: 650;
    color: var(--text);
  }
}

.tl__svg {
  display: block;
}

.tl__track {
  fill: var(--surface-2);
  stroke: var(--viz-grid);
  stroke-width: 1;
}

.tl__span {
  fill: var(--viz-on);

  @include motion-safe {
    transition: opacity 0.12s var(--ease);
  }
}

.tl__span--unknown {
  fill: var(--viz-deemph);
}

.tl:has(.tl__hit:hover, .tl__hit:focus-visible) .tl__span:not(.tl__span--active) {
  opacity: 0.45;
}

.tl__ticks text {
  fill: var(--viz-ink);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;

  &:first-child {
    text-anchor: start;
  }

  &:last-child {
    text-anchor: end;
  }
}

.tl__hit {
  fill: transparent;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
}

.tl__legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: var(--sp-2);
  font-size: 0.75rem;
  color: var(--text-muted);
}

.tl__key {
  inline-size: 11px;
  block-size: 11px;
  border-radius: 3px;

  &:not(:first-child) {
    margin-inline-start: var(--sp-3);
  }
}

.tl__key--on {
  background: var(--viz-on);
}

.tl__key--off {
  background: var(--surface-2);
  box-shadow: inset 0 0 0 1px var(--viz-grid);
}

.tl__tip {
  position: absolute;
  inset-block-start: -6px;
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

.tl__tip-value {
  font-size: 0.9375rem;
  font-weight: 650;
  color: var(--text);
}

.tl__tip-meta {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.tl__tip-time {
  font-size: 0.6875rem;
  color: var(--text-faint);
}

.tl__empty {
  display: grid;
  place-items: center;
  min-height: 100px;
  color: var(--text-faint);
  font-size: 0.875rem;
}
</style>
