<script setup lang="ts">
/**
 * Väljer lampor till en grupp.
 *
 * En lampa följer alltid gruppen – tänds när den slås på, släcks när den
 * slås av. "Ställ in" lägger till värden som sätts vid påslag; utan dem
 * behåller lampan sin egen inställning, vilket TV-listen behöver för att
 * kunna fortsätta följa TV-bilden via sin kamera.
 */
import { computed } from 'vue'
import type { GroupLightMember } from '@/api'
import { useLightsStore } from '@/stores/lights'
import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  KELVIN_DEFAULT,
  KELVIN_MAX,
  KELVIN_MIN,
  kelvinToHex,
} from '@/utils/lightColor'
import AppIcon from '../ui/AppIcon.vue'

const model = defineModel<GroupLightMember[]>({ required: true })

const lights = useLightsStore()

const available = computed(() => {
  const chosen = new Set(model.value.map((m) => m.id))
  return lights.items.filter((l) => !chosen.has(l.id))
})

/** Sant när lampan har värden som ska sättas vid påslag. */
function configured(m: GroupLightMember): boolean {
  return m.brightness !== null || m.color !== null || m.kelvin !== null
}

function addLight(event: Event) {
  const select = event.target as HTMLSelectElement
  const id = Number(select.value)
  select.value = ''
  if (!Number.isFinite(id)) return

  const light = lights.byId.get(id)
  if (!light) return

  // Förvalet är "Bara tänd": inga värden, lampan behåller sin inställning.
  model.value = [
    ...model.value,
    { id, name: light.name, brightness: null, color: null, kelvin: null, on: null, error: null },
  ]
}

function removeLight(index: number) {
  model.value = model.value.filter((_, i) => i !== index)
}

function update(index: number, patch: Partial<GroupLightMember>) {
  model.value = model.value.map((m, i) => (i === index ? { ...m, ...patch } : m))
}

/** Växlar mellan "Bara tänd" och "Ställ in". */
function setMode(index: number, mode: 'plain' | 'custom') {
  if (mode === 'plain') {
    update(index, { brightness: null, color: null, kelvin: null })
  } else {
    const m = model.value[index]
    update(index, { brightness: m.brightness ?? 100, kelvin: m.kelvin ?? KELVIN_DEFAULT })
  }
}

/** Färg och färgtemperatur utesluter varandra – API:t svarar 400 på båda. */
function setWhite(index: number) {
  update(index, { color: null, kelvin: model.value[index].kelvin ?? KELVIN_DEFAULT })
}

function setColor(index: number) {
  update(index, { kelvin: null, color: model.value[index].color ?? '#ff8800' })
}
</script>

<template>
  <div class="le">
    <article v-for="(m, i) in model" :key="m.id" class="le__light">
      <header class="le__head">
        <span class="le__icon" aria-hidden="true">
          <AppIcon name="lamp" :size="16" />
        </span>

        <span class="le__names">
          <strong>{{ m.name }}</strong>
          <small>{{ configured(m) ? 'Ställs in vid påslag' : 'Tänds och släcks med gruppen' }}</small>
        </span>

        <button
          type="button"
          class="le__remove"
          :aria-label="`Ta bort ${m.name} ur gruppen`"
          @click="removeLight(i)"
        >
          <AppIcon name="close" :size="14" />
        </button>
      </header>

      <div class="le__modes" role="group" aria-label="Vid på">
        <button
          type="button"
          :class="{ 'le__mode--on': !configured(m) }"
          class="le__mode"
          :aria-pressed="!configured(m)"
          @click="setMode(i, 'plain')"
        >
          Bara tänd
        </button>
        <button
          type="button"
          :class="{ 'le__mode--on': configured(m) }"
          class="le__mode"
          :aria-pressed="configured(m)"
          @click="setMode(i, 'custom')"
        >
          Ställ in
        </button>
      </div>

      <div v-if="configured(m)" class="le__settings">
        <label class="le__field">
          <span class="le__label">
            Ljusstyrka
            <span class="num">{{ m.brightness ?? 100 }} %</span>
          </span>
          <input
            :value="m.brightness ?? 100"
            type="range"
            class="le__range"
            :min="BRIGHTNESS_MIN"
            :max="BRIGHTNESS_MAX"
            @input="update(i, { brightness: Number(($event.target as HTMLInputElement).value) })"
          />
        </label>

        <div class="le__modes" role="group" aria-label="Vitt eller färg">
          <button
            type="button"
            class="le__mode"
            :class="{ 'le__mode--on': m.color === null }"
            :aria-pressed="m.color === null"
            @click="setWhite(i)"
          >
            Vitt
          </button>
          <button
            type="button"
            class="le__mode"
            :class="{ 'le__mode--on': m.color !== null }"
            :aria-pressed="m.color !== null"
            @click="setColor(i)"
          >
            Färg
          </button>
        </div>

        <label v-if="m.color === null" class="le__field">
          <span class="le__label">
            Färgtemperatur
            <span class="num">{{ m.kelvin ?? KELVIN_DEFAULT }} K</span>
          </span>
          <input
            :value="m.kelvin ?? KELVIN_DEFAULT"
            type="range"
            class="le__range"
            :min="KELVIN_MIN"
            :max="KELVIN_MAX"
            step="100"
            @input="update(i, { kelvin: Number(($event.target as HTMLInputElement).value) })"
          />
          <span
            class="le__preview"
            :style="{ background: kelvinToHex(m.kelvin ?? KELVIN_DEFAULT) }"
            aria-hidden="true"
          />
        </label>

        <label v-else class="le__field le__field--color">
          <span class="le__label">Färg</span>
          <input
            :value="m.color"
            type="color"
            class="le__color"
            aria-label="Välj färg"
            @input="update(i, { color: ($event.target as HTMLInputElement).value })"
          />
        </label>
      </div>
    </article>

    <select
      v-if="available.length"
      class="le__add"
      aria-label="Lägg till lampa i gruppen"
      @change="addLight"
    >
      <option value="">+ Lägg till lampa</option>
      <option v-for="l in available" :key="l.id" :value="l.id">{{ l.name }}</option>
    </select>

    <p v-else-if="!lights.items.length" class="le__none">
      Inga lampor hittades. Lägg till dem i Govee-appen först.
    </p>
    <p v-else class="le__none">Alla lampor är med i gruppen.</p>
  </div>
</template>

<style scoped lang="scss">
.le {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.le__light {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}

.le__head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.le__icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 30px;
  block-size: 30px;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-xs);
}

.le__names {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 0.875rem;
  }

  small {
    @include truncate;

    font-size: 0.6875rem;
    color: var(--text-muted);
  }
}

.le__remove {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  flex: none;
  inline-size: 30px;
  block-size: 30px;
  color: var(--text-faint);
  border-radius: var(--r-xs);

  &:hover {
    color: var(--danger);
    background: var(--danger-soft);
  }
}

.le__modes {
  display: flex;
  gap: var(--sp-2);
}

.le__mode {
  @include focus-ring(-2px);

  flex: 1;
  min-height: 38px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text-muted);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:hover {
    color: var(--text);
  }
}

.le__mode--on {
  color: var(--text);
  background: var(--accent-soft);
  border-color: var(--accent);
}

.le__settings {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.le__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.le__field--color {
  align-items: flex-start;
}

.le__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-2);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-muted);
}

.le__range {
  inline-size: 100%;
  block-size: 38px;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;

  @include focus-ring;
}

.le__preview {
  block-size: 6px;
  border-radius: var(--r-full);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
}

.le__color {
  inline-size: 56px;
  block-size: 38px;
  padding: 3px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  cursor: pointer;

  @include focus-ring;
}

.le__add {
  width: 100%;
  min-height: 42px;
  padding: 0 11px;
  /* 16px hindrar iOS från att zooma in vid fokus. */
  font-size: 16px;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
  }
}

.le__none {
  font-size: 0.75rem;
  color: var(--text-faint);
}
</style>
