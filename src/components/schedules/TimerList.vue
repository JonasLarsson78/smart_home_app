<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, api, type Timer } from '@/api'
import { useToastStore } from '@/stores/toasts'
import { dateTime, minutesToDuration, relative } from '@/utils/format'
import AppIcon from '../ui/AppIcon.vue'
import EmptyState from '../ui/EmptyState.vue'

const props = defineProps<{ timers: Timer[] }>()
const emit = defineEmits<{ changed: [] }>()

const toasts = useToastStore()
const busyId = ref<number | null>(null)

/** API:t rapporterar antingen en tidpunkt eller minuter kvar. */
function describe(t: Timer): string {
  if (t.at) return relative(t.at)
  if (t.inMinutes !== null) return `om ${minutesToDuration(t.inMinutes)}`
  return 'Väntande'
}

async function remove(t: Timer) {
  busyId.value = t.id
  try {
    await api.timers.remove(t.id)
    toasts.success('Timern togs bort.')
    emit('changed')
  } catch (err) {
    toasts.error(err instanceof ApiError ? err.message : 'Kunde inte ta bort timern.')
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <EmptyState
    v-if="!props.timers.length"
    icon="clock"
    title="Inga väntande timers"
    hint="En timer gör en engångsåtgärd, t.ex. släcka om två timmar."
  />

  <ul v-else class="tl">
    <li v-for="t in props.timers" :key="t.id" class="tl__item">
      <span class="tl__action" :class="`tl__action--${t.action}`">
        <AppIcon name="clock" :size="15" />
        {{ t.action === 'on' ? 'Slå på' : 'Stäng av' }}
      </span>

      <span class="tl__when">
        <strong>{{ describe(t) }}</strong>
        <small v-if="t.at">{{ dateTime(t.at) }}</small>
      </span>

      <button
        type="button"
        class="tl__icon"
        :disabled="busyId === t.id"
        :aria-label="`Ta bort timern ${describe(t)}`"
        @click="remove(t)"
      >
        <AppIcon name="trash" :size="16" />
      </button>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.tl {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  list-style: none;
  padding: 0;
}

.tl__item {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}

.tl__action {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: var(--r-full);
  white-space: nowrap;
}

.tl__action--on {
  color: var(--on);
  background: var(--on-soft);
}

.tl__action--off {
  color: var(--text-muted);
  background: var(--surface-hover);
}

.tl__when {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 0.875rem;
    font-weight: 600;
  }

  small {
    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.tl__icon {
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
