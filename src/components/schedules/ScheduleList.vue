<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, api, type Schedule } from '@/api'
import { useToastStore } from '@/stores/toasts'
import { days as fmtDays, sunLabel } from '@/utils/format'
import AppIcon from '../ui/AppIcon.vue'
import EmptyState from '../ui/EmptyState.vue'

const props = defineProps<{ schedules: Schedule[] }>()
const emit = defineEmits<{ changed: [] }>()

const toasts = useToastStore()
const busyId = ref<number | null>(null)

function describe(s: Schedule): string {
  if (s.sun) return sunLabel(s.sun, s.offsetMinutes)
  return s.time ?? 'Okänd tid'
}

function fail(err: unknown, fallback: string) {
  toasts.error(err instanceof ApiError ? err.message : fallback)
}

async function toggleEnabled(s: Schedule) {
  busyId.value = s.id
  try {
    await api.schedules.setEnabled(s.id, !s.enabled)
    emit('changed')
  } catch (err) {
    fail(err, 'Kunde inte ändra schemat.')
  } finally {
    busyId.value = null
  }
}

async function remove(s: Schedule) {
  // Ett borttaget schema går inte att återskapa från appen.
  if (!window.confirm(`Ta bort schemat "${describe(s)} – slå ${s.action === 'on' ? 'på' : 'av'}"?`)) {
    return
  }
  busyId.value = s.id
  try {
    await api.schedules.remove(s.id)
    toasts.success('Schemat togs bort.')
    emit('changed')
  } catch (err) {
    fail(err, 'Kunde inte ta bort schemat.')
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <EmptyState
    v-if="!props.schedules.length"
    icon="calendar"
    title="Inga scheman"
    hint="Lägg till ett klockslag eller styr efter solens upp- och nedgång."
  />

  <ul v-else class="sl">
    <li
      v-for="s in props.schedules"
      :key="s.id"
      class="sl__item"
      :class="{ 'sl__item--off': !s.enabled }"
    >
      <span class="sl__action" :class="`sl__action--${s.action}`">
        <AppIcon name="power" :size="15" />
        {{ s.action === 'on' ? 'På' : 'Av' }}
      </span>

      <span class="sl__when">
        <strong>{{ describe(s) }}</strong>
        <small>{{ fmtDays(s.days) }}</small>
      </span>

      <button
        type="button"
        class="sl__btn"
        :disabled="busyId === s.id"
        :aria-pressed="s.enabled"
        :title="s.enabled ? 'Pausa schemat' : 'Aktivera schemat'"
        @click="toggleEnabled(s)"
      >
        {{ s.enabled ? 'Aktivt' : 'Pausat' }}
      </button>

      <button
        type="button"
        class="sl__icon"
        :disabled="busyId === s.id"
        :aria-label="`Ta bort schemat ${describe(s)}`"
        @click="remove(s)"
      >
        <AppIcon name="trash" :size="16" />
      </button>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.sl {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  list-style: none;
  padding: 0;
}

.sl__item {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}

.sl__item--off {
  opacity: 0.6;
}

.sl__action {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: var(--r-full);
}

.sl__action--on {
  color: var(--on);
  background: var(--on-soft);
}

.sl__action--off {
  color: var(--text-muted);
  background: var(--surface-hover);
}

.sl__when {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    /* Ingen truncate: "30 min före solnedgång" klipptes mitt i. Raden får
       hellre bli två än att dölja vad schemat gör. */
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.25;
  }

  small {
    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.sl__btn {
  @include focus-ring;

  padding: 5px 10px;
  font-size: 0.75rem;
  font-weight: 550;
  color: var(--text-muted);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  white-space: nowrap;

  &:hover:not(:disabled) {
    color: var(--text);
    border-color: var(--border-strong);
  }

  &[aria-pressed='true'] {
    color: var(--success);
    border-color: color-mix(in oklab, var(--success) 45%, var(--border));
  }

  &:disabled {
    opacity: 0.5;
  }
}

.sl__icon {
  @include focus-ring;
  @include tap-target(36px);

  display: grid;
  place-items: center;
  color: var(--text-faint);
  border-radius: var(--r-sm);

  &:hover:not(:disabled) {
    color: var(--danger);
    background: var(--danger-soft);
  }

  &:disabled {
    opacity: 0.5;
  }
}
</style>
