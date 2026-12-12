<script setup lang="ts">
/**
 * Färgväljare för en grupps ikon.
 *
 * Värdet är en hexfärg, precis som API:t lagrar den. Förvalen är validerade
 * mot båda ytorna appen ritar på och visas exakt. En egen färg tillåts också;
 * behöver den justeras för att synas i båda teman visar rutan den justerade
 * varianten och texten säger till.
 */
import { computed, ref, watch } from 'vue'
import { GROUP_COLOR_PRESETS, isPreset, normalizeHex, safeIconColor } from '@/utils/groupColors'
import AppIcon from './ui/AppIcon.vue'
import type { IconName } from './ui/icons'

const props = defineProps<{ previewIcon: IconName }>()

const model = defineModel<string>({ required: true })

/** Råtext medan man skriver – `model` uppdateras först när hexen är giltig. */
const draft = ref('')

watch(
  model,
  (next) => {
    // Håller fältet i synk när en förvald färg klickas, utan att skriva över
    // det man just håller på att skriva.
    if (normalizeHex(draft.value) !== normalizeHex(next)) draft.value = next ?? ''
  },
  { immediate: true },
)

const normalized = computed(() => normalizeHex(model.value))
const custom = computed(() => normalized.value !== null && !isPreset(normalized.value))

/** Rutan visar färgen som den FAKTISKT kommer ritas, efter läsbarhetsjustering. */
const customStyle = computed(() => {
  const safe = normalized.value ? safeIconColor(normalized.value) : null
  return safe ? { '--group-color-safe': safe } : undefined
})

/** Sant när en egen färg behövde justeras för att bli läsbar. */
const adjusted = computed(() => {
  if (!normalized.value) return false
  const safe = safeIconColor(normalized.value)
  return safe !== null && safe !== normalized.value
})

/** Ogiltig text ska säga till, men bara när man faktiskt skrivit något. */
const draftInvalid = computed(
  () => draft.value.trim() !== '' && normalizeHex(draft.value) === null,
)

function commitDraft() {
  const hex = normalizeHex(draft.value)
  if (hex) model.value = hex
  else if (draft.value.trim() === '') model.value = ''
}

function pick(hex: string) {
  // Klick på den valda färgen nollställer – slipper en separat rensa-knapp.
  model.value = normalized.value === hex ? '' : hex
}
</script>

<template>
  <div class="gcp">
    <div class="gcp__swatches" role="radiogroup" aria-label="Färg på ikonen">
      <button
        type="button"
        class="gcp__swatch"
        :class="{ 'gcp__swatch--on': normalized === null }"
        role="radio"
        :aria-checked="normalized === null"
        title="Standard"
        @click="model = ''"
      >
        <AppIcon :name="props.previewIcon" :size="18" />
        <span class="sr-only">Standardfärg</span>
      </button>

      <button
        v-for="p in GROUP_COLOR_PRESETS"
        :key="p.hex"
        type="button"
        class="gcp__swatch"
        :class="{ 'gcp__swatch--on': normalized === p.hex }"
        :style="{ '--group-color-safe': p.hex }"
        role="radio"
        :aria-checked="normalized === p.hex"
        :title="`${p.label} ${p.hex}`"
        @click="pick(p.hex)"
      >
        <!-- Ikonen i färgen, inte en tom prick: så kommer den faktiskt se ut. -->
        <AppIcon :name="props.previewIcon" :size="18" />
        <span class="sr-only">{{ p.label }}</span>
      </button>

      <!-- Egen färg visas som en egen ruta när den inte är ett förval. -->
      <span
        v-if="custom"
        class="gcp__swatch gcp__swatch--on"
        :style="customStyle"
        :title="`Egen färg ${normalized}`"
      >
        <AppIcon :name="props.previewIcon" :size="18" />
      </span>
    </div>

    <div class="gcp__custom">
      <label class="gcp__label" for="group-color-hex">Egen hexfärg</label>

      <div class="gcp__row">
        <input
          id="group-color-hex"
          v-model="draft"
          type="text"
          class="gcp__hex"
          spellcheck="false"
          autocomplete="off"
          maxlength="9"
          placeholder="#f59e0b"
          :aria-invalid="draftInvalid"
          aria-describedby="group-color-hint"
          @change="commitDraft"
          @blur="commitDraft"
          @keydown.enter.prevent="commitDraft"
        />

        <!-- Systemets färgväljare för den som vill peka i stället för skriva. -->
        <input
          type="color"
          class="gcp__native"
          :value="normalized ?? '#3987e5'"
          aria-label="Välj färg visuellt"
          @input="model = ($event.target as HTMLInputElement).value"
        />
      </div>

      <p v-if="draftInvalid" class="gcp__error" role="alert">
        Skriv färgen som hex, t.ex. <code>#f59e0b</code>.
      </p>
      <p v-else-if="adjusted" id="group-color-hint" class="gcp__hint">
        <strong>{{ normalized }}</strong> sparas, men visas en aning justerad i
        ljushet – annars syns den inte i båda teman.
      </p>
      <p v-else id="group-color-hint" class="gcp__hint">
        Sparas och visas exakt som du anger den. Mycket ljusa eller mörka
        färger justeras i ljushet när de visas, så ikonen syns i båda teman.
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.gcp {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.gcp__swatches {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}

.gcp__swatch {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  /* 44px träffyta även på telefon. */
  inline-size: 44px;
  block-size: 44px;
  color: var(--group-color-safe, var(--text-faint));
  background: color-mix(in oklab, var(--group-color-safe, var(--surface-2)) 14%, var(--surface-2));
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  @include motion-safe {
    transition: border-color 0.14s var(--ease);
  }

  &:hover {
    border-color: var(--border-strong);
  }
}

.gcp__swatch--on {
  border-color: var(--group-color-safe, var(--accent));
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--group-color-safe, var(--accent)) 35%, transparent);
}

.gcp__custom {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.gcp__label {
  font-size: 0.75rem;
  font-weight: 550;
  color: var(--text-muted);
}

.gcp__row {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.gcp__hex {
  inline-size: 118px;
  min-height: 44px;
  padding: 0 11px;
  /* 16px hindrar iOS från att zooma in vid fokus. */
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
    border-color: var(--accent);
  }

  &[aria-invalid='true'] {
    border-color: var(--danger);
  }
}

.gcp__native {
  inline-size: 48px;
  block-size: 44px;
  padding: 3px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  cursor: pointer;

  @include focus-ring;
}

.gcp__hint {
  max-width: 48ch;
  font-size: 0.75rem;
  color: var(--text-faint);
}

.gcp__error {
  font-size: 0.75rem;
  color: var(--danger);

  code {
    padding: 1px 5px;
    background: var(--surface-2);
    border-radius: var(--r-xs);
  }
}
</style>
