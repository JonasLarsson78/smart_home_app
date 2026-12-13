<script setup lang="ts">
/**
 * En Govee-lampa med reglage.
 *
 * Lampor har ett känt läge, till skillnad från IR – därför en riktig växlare.
 *
 * Reglagen skickar på `change`, inte `input`: ett drag ger dussintals
 * värden, och Govee har en dygnskvot att hushålla med.
 */
import { computed, ref, watch } from 'vue'
import type { Light } from '@/api'
import { useLightsStore } from '@/stores/lights'
import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  KELVIN_DEFAULT,
  KELVIN_MAX,
  KELVIN_MIN,
  describeLight,
  isControllable,
  kelvinToHex,
  lightSwatch,
} from '@/utils/lightColor'
import AppIcon from '../ui/AppIcon.vue'
import PowerSwitch from '../ui/PowerSwitch.vue'

const props = defineProps<{ light: Light }>()
const emit = defineEmits<{ rename: [light: Light] }>()

const lights = useLightsStore()

const busy = computed(() => lights.isBusy(props.light.id))
const usable = computed(() => isControllable(props.light))
const swatch = computed(() => lightSwatch(props.light))
const status = computed(() => describeLight(props.light))

/** Vilket läge reglagen visar. Färg och temperatur utesluter varandra. */
const mode = computed<'color' | 'white'>(() => (props.light.color ? 'color' : 'white'))

/* Lokala värden medan man drar, så reglaget inte hoppar tillbaka. */
const brightness = ref(props.light.brightness ?? 100)
const kelvin = ref(props.light.kelvin ?? KELVIN_DEFAULT)
const color = ref(props.light.color ?? '#ffaa55')

watch(
  () => props.light,
  (l) => {
    // Rör inte reglaget mitt i ett drag – bara när servern gett nytt värde.
    if (!busy.value) {
      if (l.brightness !== null) brightness.value = l.brightness
      if (l.kelvin !== null) kelvin.value = l.kelvin
      if (l.color) color.value = l.color
    }
  },
)

const previewKelvin = computed(() => kelvinToHex(kelvin.value))

function commitBrightness() {
  if (brightness.value === props.light.brightness) return
  void lights.set(props.light.id, { brightness: brightness.value })
}

function commitKelvin() {
  // Skickas aldrig ihop med color – API:t svarar 400 på det.
  void lights.set(props.light.id, { kelvin: kelvin.value })
}

function commitColor() {
  void lights.set(props.light.id, { color: color.value })
}
</script>

<template>
  <article class="lc" :class="{ 'lc--on': light.on === true, 'lc--off': !usable }">
    <header class="lc__head">
      <span
        class="lc__dot"
        :class="{ 'lc__dot--dark': !swatch }"
        :style="swatch ? { background: swatch } : undefined"
        aria-hidden="true"
      />

      <span class="lc__names">
        <strong>{{ light.name }}</strong>
        <small>
          {{ status }}
          <template v-if="light.sku"> · {{ light.sku }}</template>
        </small>
      </span>

      <button
        type="button"
        class="lc__rename"
        :aria-label="`Byt namn på ${light.name}`"
        @click="emit('rename', light)"
      >
        <AppIcon name="pencil" :size="16" />
      </button>

      <PowerSwitch
        :state="usable ? light.on : null"
        :name="light.name"
        :busy="busy"
        :disabled="!usable"
        @toggle="lights.power(light.id, 'toggle')"
      />
    </header>

    <p v-if="light.error" class="lc__error" role="status">{{ light.error }}</p>
    <p v-else-if="light.online === false" class="lc__error" role="status">
      Lampan är inte ansluten.
    </p>

    <div v-else-if="usable" class="lc__controls">
      <label class="lc__field">
        <span class="lc__label">
          Ljusstyrka
          <span class="lc__value num">{{ brightness }} %</span>
        </span>
        <input
          v-model.number="brightness"
          type="range"
          class="lc__range lc__range--bright"
          :min="BRIGHTNESS_MIN"
          :max="BRIGHTNESS_MAX"
          :disabled="busy"
          @change="commitBrightness"
        />
      </label>

      <label class="lc__field">
        <span class="lc__label">
          Färgtemperatur
          <span class="lc__value num">{{ kelvin }} K</span>
        </span>
        <input
          v-model.number="kelvin"
          type="range"
          class="lc__range lc__range--kelvin"
          :min="KELVIN_MIN"
          :max="KELVIN_MAX"
          step="100"
          :disabled="busy"
          @change="commitKelvin"
        />
        <span class="lc__hint">
          <span>Varmvitt</span>
          <span class="lc__preview" :style="{ background: previewKelvin }" aria-hidden="true" />
          <span>Kallvitt</span>
        </span>
      </label>

      <div class="lc__field">
        <span class="lc__label">
          Färg
          <span v-if="mode === 'color'" class="lc__value">aktiv</span>
        </span>
        <div class="lc__color">
          <input
            v-model="color"
            type="color"
            class="lc__swatch-input"
            :disabled="busy"
            aria-label="Välj färg"
            @change="commitColor"
          />
          <span class="lc__hint lc__hint--left">
            Färg och färgtemperatur utesluter varandra – det du ändrar vinner.
          </span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
.lc {
  @include card;

  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-4);
}

.lc--on {
  border-color: color-mix(in oklab, var(--on) 30%, var(--border));
}

.lc--off {
  opacity: 0.75;
}

.lc__head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

/* Pricken visar den färg lampan faktiskt lyser med. */
.lc__dot {
  flex: none;
  inline-size: 30px;
  block-size: 30px;
  border-radius: var(--r-full);
  box-shadow:
    inset 0 0 0 1px rgb(0 0 0 / 0.2),
    0 0 12px -2px currentColor;
}

.lc__dot--dark {
  background: var(--surface-2);
  box-shadow: inset 0 0 0 1px var(--border-strong);
}

.lc__names {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 0.9375rem;
  }

  small {
    @include truncate;

    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.lc__rename {
  @include focus-ring;
  @include tap-target(36px);

  display: grid;
  place-items: center;
  flex: none;
  color: var(--text-faint);
  border-radius: var(--r-sm);

  &:hover {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.lc__error {
  padding: var(--sp-2) var(--sp-3);
  font-size: 0.8125rem;
  color: var(--status-warning);
  background: var(--warn-soft);
  border-radius: var(--r-sm);
}

.lc__controls {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.lc__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lc__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-2);
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text-muted);
}

.lc__value {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text);
}

.lc__range {
  inline-size: 100%;
  /* 44px träffyta: reglaget dras med tummen. */
  block-size: 44px;
  margin: 0;
  background: none;
  accent-color: var(--accent);
  cursor: pointer;

  @include focus-ring;

  &:disabled {
    opacity: 0.5;
    cursor: progress;
  }
}

.lc__hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  font-size: 0.6875rem;
  color: var(--text-faint);
}

.lc__hint--left {
  justify-content: flex-start;
  max-inline-size: 30ch;
  line-height: 1.35;
}

.lc__preview {
  inline-size: 44px;
  block-size: 8px;
  border-radius: var(--r-full);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
}

.lc__color {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.lc__swatch-input {
  inline-size: 56px;
  block-size: 44px;
  flex: none;
  padding: 3px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  cursor: pointer;

  @include focus-ring;

  &:disabled {
    opacity: 0.5;
  }
}
</style>
