<script setup lang="ts">
/** Engångstimer: om X minuter, eller vid en bestämd tidpunkt. */
import { computed, ref, watch } from 'vue'
import type { SwitchAction, TimerCreate } from '@/api'
import { minutesToDuration } from '@/utils/format'
import AppButton from '../ui/AppButton.vue'
import AppSheet from '../ui/AppSheet.vue'
import FormField from '../ui/FormField.vue'

const props = defineProps<{ open: boolean; target: string; saving?: boolean }>()
const emit = defineEmits<{ close: []; submit: [body: TimerCreate] }>()

const action = ref<SwitchAction>('off')
const mode = ref<'in' | 'at'>('in')
const minutes = ref(120)
const at = ref('')
const error = ref<string | null>(null)

/** Vanligaste valen – de flesta timers är "släck om en stund". */
const PRESETS = [15, 30, 60, 120, 480]

function defaultAt(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  // datetime-local vill ha lokal tid utan zon: YYYY-MM-DDTHH:MM
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    action.value = 'off'
    mode.value = 'in'
    minutes.value = 120
    at.value = defaultAt()
    error.value = null
  },
)

const preview = computed(() => {
  const what = action.value === 'on' ? 'Slår på' : 'Stänger av'
  if (mode.value === 'in') return `${what} om ${minutesToDuration(minutes.value)}`
  return at.value ? `${what} ${at.value.replace('T', ' kl. ')}` : `${what} vid valt klockslag`
})

function submit() {
  error.value = null

  if (mode.value === 'in') {
    if (!Number.isFinite(minutes.value) || minutes.value < 1) {
      error.value = 'Ange minst 1 minut.'
      return
    }
    emit('submit', { action: action.value, in_minutes: Math.round(minutes.value) })
    return
  }

  if (!at.value) {
    error.value = 'Välj en tidpunkt.'
    return
  }
  if (new Date(at.value).getTime() <= Date.now()) {
    error.value = 'Tidpunkten måste ligga i framtiden.'
    return
  }
  emit('submit', { action: action.value, at: at.value })
}
</script>

<template>
  <AppSheet :open="open" :title="`Ny timer för ${target}`" @close="emit('close')">
    <form class="tf" @submit.prevent="submit">
      <FormField label="Vad ska hända">
        <div class="tf__seg">
          <button
            type="button"
            :class="{ 'tf__seg-on': action === 'on' }"
            :aria-pressed="action === 'on'"
            @click="action = 'on'"
          >
            Slå på
          </button>
          <button
            type="button"
            :class="{ 'tf__seg-on': action === 'off' }"
            :aria-pressed="action === 'off'"
            @click="action = 'off'"
          >
            Stäng av
          </button>
        </div>
      </FormField>

      <FormField label="När">
        <div class="tf__seg">
          <button
            type="button"
            :class="{ 'tf__seg-on': mode === 'in' }"
            :aria-pressed="mode === 'in'"
            @click="mode = 'in'"
          >
            Om en stund
          </button>
          <button
            type="button"
            :class="{ 'tf__seg-on': mode === 'at' }"
            :aria-pressed="mode === 'at'"
            @click="mode = 'at'"
          >
            Vid klockslag
          </button>
        </div>
      </FormField>

      <template v-if="mode === 'in'">
        <div class="tf__presets">
          <button
            v-for="p in PRESETS"
            :key="p"
            type="button"
            class="tf__chip"
            :class="{ 'tf__chip--on': minutes === p }"
            :aria-pressed="minutes === p"
            @click="minutes = p"
          >
            {{ minutesToDuration(p) }}
          </button>
        </div>

        <FormField v-slot="{ id }" label="Eller ange minuter">
          <input :id="id" v-model.number="minutes" type="number" min="1" max="10080" />
        </FormField>
      </template>

      <FormField v-else v-slot="{ id }" label="Tidpunkt">
        <input :id="id" v-model="at" type="datetime-local" />
      </FormField>

      <p class="tf__preview">{{ preview }}</p>
      <p v-if="error" class="tf__error" role="alert">{{ error }}</p>
    </form>

    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">Avbryt</AppButton>
      <AppButton variant="primary" :loading="props.saving" @click="submit">Starta timer</AppButton>
    </template>
  </AppSheet>
</template>

<style scoped lang="scss">
.tf {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.tf__seg {
  display: flex;
  gap: var(--sp-2);

  button {
    @include focus-ring;

    flex: 1;
    min-height: 42px;
    font-size: 0.875rem;
    font-weight: 550;
    color: var(--text-muted);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--r-sm);

    &:hover {
      color: var(--text);
    }
  }
}

.tf__seg-on {
  color: var(--text) !important;
  background: var(--accent-soft) !important;
  border-color: var(--accent) !important;
}

.tf__presets {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}

.tf__chip {
  @include focus-ring;

  min-height: 36px;
  padding: 0 13px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text-muted);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-full);

  &:hover {
    color: var(--text);
  }
}

.tf__chip--on {
  color: var(--text);
  background: var(--accent-soft);
  border-color: var(--accent);
}

.tf__preview {
  padding: var(--sp-3);
  font-size: 0.875rem;
  font-weight: 550;
  background: var(--surface-2);
  border-left: 2px solid var(--accent);
  border-radius: var(--r-sm);
}

.tf__error {
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
