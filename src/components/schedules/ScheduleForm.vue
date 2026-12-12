<script setup lang="ts">
/** Formulär för ett schema: klockslag eller solhändelse med offset. */
import { computed, ref, watch } from 'vue'
import type { ScheduleCreate, SwitchAction } from '@/api'
import AppButton from '../ui/AppButton.vue'
import AppSheet from '../ui/AppSheet.vue'
import FormField from '../ui/FormField.vue'

const props = defineProps<{ open: boolean; target: string; saving?: boolean }>()
const emit = defineEmits<{
  close: []
  submit: [body: ScheduleCreate]
}>()

type Mode = 'time' | 'sun'

const action = ref<SwitchAction>('on')
const mode = ref<Mode>('time')
const time = ref('07:00')
const sun = ref<'sunrise' | 'sunset'>('sunset')
const offset = ref(0)
const dayPreset = ref('alla')
const error = ref<string | null>(null)

const DAY_PRESETS = [
  { value: 'alla', label: 'Varje dag' },
  { value: 'weekdays', label: 'Vardagar' },
  { value: 'weekend', label: 'Helger' },
]

// Nollställer formuläret varje gång arket öppnas.
watch(
  () => props.open,
  (open) => {
    if (!open) return
    action.value = 'on'
    mode.value = 'time'
    time.value = '07:00'
    sun.value = 'sunset'
    offset.value = 0
    dayPreset.value = 'alla'
    error.value = null
  },
)

const preview = computed(() => {
  const what = action.value === 'on' ? 'Slå på' : 'Stäng av'
  if (mode.value === 'time') return `${what} kl. ${time.value}`
  const base = sun.value === 'sunrise' ? 'soluppgång' : 'solnedgång'
  if (!offset.value) return `${what} vid ${base}`
  const mins = Math.abs(offset.value)
  return `${what} ${mins} min ${offset.value < 0 ? 'före' : 'efter'} ${base}`
})

/** Vyn äger anropet och `saving`; formuläret validerar bara och skickar upp. */
function submit() {
  error.value = null

  if (mode.value === 'time' && !/^\d{2}:\d{2}$/.test(time.value)) {
    error.value = 'Ange tiden som HH:MM.'
    return
  }

  emit(
    'submit',
    mode.value === 'time'
      ? { action: action.value, time: time.value, days: [dayPreset.value] }
      : {
          action: action.value,
          sun: sun.value,
          offset_minutes: offset.value,
          days: [dayPreset.value],
        },
  )
}
</script>

<template>
  <AppSheet :open="open" :title="`Nytt schema för ${target}`" @close="emit('close')">
    <form class="sf" @submit.prevent="submit">
      <FormField label="Vad ska hända">
        <div class="sf__seg">
          <button
            type="button"
            :class="{ 'sf__seg-on': action === 'on' }"
            :aria-pressed="action === 'on'"
            @click="action = 'on'"
          >
            Slå på
          </button>
          <button
            type="button"
            :class="{ 'sf__seg-on': action === 'off' }"
            :aria-pressed="action === 'off'"
            @click="action = 'off'"
          >
            Stäng av
          </button>
        </div>
      </FormField>

      <FormField label="Styr efter">
        <div class="sf__seg">
          <button
            type="button"
            :class="{ 'sf__seg-on': mode === 'time' }"
            :aria-pressed="mode === 'time'"
            @click="mode = 'time'"
          >
            Klockslag
          </button>
          <button
            type="button"
            :class="{ 'sf__seg-on': mode === 'sun' }"
            :aria-pressed="mode === 'sun'"
            @click="mode = 'sun'"
          >
            Solen
          </button>
        </div>
      </FormField>

      <FormField v-if="mode === 'time'" v-slot="{ id }" label="Tid">
        <input :id="id" v-model="time" type="time" required />
      </FormField>

      <template v-else>
        <FormField v-slot="{ id }" label="Solhändelse">
          <select :id="id" v-model="sun">
            <option value="sunset">Solnedgång</option>
            <option value="sunrise">Soluppgång</option>
          </select>
        </FormField>

        <FormField
          v-slot="{ id, describedBy }"
          label="Förskjutning (minuter)"
          hint="Negativt tal = före, positivt = efter. 0 = exakt vid solhändelsen."
        >
          <input
            :id="id"
            v-model.number="offset"
            type="number"
            step="5"
            min="-720"
            max="720"
            :aria-describedby="describedBy"
          />
        </FormField>
      </template>

      <FormField v-slot="{ id }" label="Dagar">
        <select :id="id" v-model="dayPreset">
          <option v-for="p in DAY_PRESETS" :key="p.value" :value="p.value">{{ p.label }}</option>
        </select>
      </FormField>

      <p class="sf__preview">{{ preview }}</p>
      <p v-if="error" class="sf__error" role="alert">{{ error }}</p>
    </form>

    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">Avbryt</AppButton>
      <AppButton variant="primary" :loading="props.saving" @click="submit">Spara schema</AppButton>
    </template>
  </AppSheet>
</template>

<style scoped lang="scss">
.sf {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.sf__seg {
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

.sf__seg-on {
  color: var(--text) !important;
  background: var(--accent-soft) !important;
  border-color: var(--accent) !important;
}

/* Sammanfattning i klartext, så man ser vad som faktiskt sparas. */
.sf__preview {
  padding: var(--sp-3);
  font-size: 0.875rem;
  font-weight: 550;
  color: var(--text);
  background: var(--surface-2);
  border-left: 2px solid var(--accent);
  border-radius: var(--r-sm);
}

.sf__error {
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
