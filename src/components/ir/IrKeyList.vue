<script setup lang="ts">
/**
 * Ordnad lista med IR-knappar, t.ex. för "Vid på".
 *
 * Ordningen är betydelsefull – knapparna trycks i tur och ordning – så
 * listan går att flytta om, inte bara fylla på.
 */
import { computed } from 'vue'
import { IR_KEYS, MAX_KEYS, keyLabel } from '@/utils/irKeys'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ label: string; describedBy?: string }>()

const model = defineModel<string[]>({ required: true })

const full = computed(() => model.value.length >= MAX_KEYS)

function add(key: string) {
  if (!key || full.value) return
  model.value = [...model.value, key]
}

function remove(index: number) {
  model.value = model.value.filter((_, i) => i !== index)
}

/** Flyttar en knapp ett steg, utan att kunna gå utanför listan. */
function move(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= model.value.length) return
  const next = [...model.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  model.value = next
}

function onPick(event: Event) {
  const select = event.target as HTMLSelectElement
  add(select.value)
  select.value = '' // tillbaka till platshållaren
}
</script>

<template>
  <div class="kl">
    <ol v-if="model.length" class="kl__list">
      <li v-for="(key, i) in model" :key="`${key}-${i}`" class="kl__item">
        <span class="kl__order" aria-hidden="true">{{ i + 1 }}</span>
        <span class="kl__name">{{ keyLabel(key) }}</span>

        <span class="kl__tools">
          <button
            type="button"
            class="kl__tool"
            :disabled="i === 0"
            :aria-label="`Flytta ${keyLabel(key)} uppåt`"
            @click="move(i, -1)"
          >
            <AppIcon name="chevron-up" :size="15" />
          </button>
          <button
            type="button"
            class="kl__tool"
            :disabled="i === model.length - 1"
            :aria-label="`Flytta ${keyLabel(key)} nedåt`"
            @click="move(i, 1)"
          >
            <AppIcon name="chevron-down" :size="15" />
          </button>
          <button
            type="button"
            class="kl__tool kl__tool--remove"
            :aria-label="`Ta bort ${keyLabel(key)}`"
            @click="remove(i)"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </span>
      </li>
    </ol>

    <!-- Tom lista betyder att apparaten inte gör något vid åtgärden. -->
    <p v-else class="kl__empty">Inget</p>

    <select
      class="kl__add"
      :disabled="full"
      :aria-label="`Lägg till knapp – ${props.label}`"
      :aria-describedby="props.describedBy"
      @change="onPick"
    >
      <option value="">{{ full ? `Max ${MAX_KEYS} knappar` : '+ Lägg till knapp' }}</option>
      <option v-for="k in IR_KEYS" :key="k" :value="k">{{ keyLabel(k) }}</option>
    </select>
  </div>
</template>

<style scoped lang="scss">
.kl {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.kl__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  list-style: none;
  padding: 0;
  margin: 0;
}

.kl__item {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 4px 4px 4px 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
}

.kl__order {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 18px;
  block-size: 18px;
  font-size: 0.6875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-faint);
  background: var(--surface-2);
  border-radius: var(--r-full);
}

.kl__name {
  @include truncate;

  flex: 1;
  font-size: 0.8125rem;
}

.kl__tools {
  display: flex;
  gap: 2px;
}

.kl__tool {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  inline-size: 30px;
  block-size: 30px;
  color: var(--text-faint);
  border-radius: var(--r-xs);

  &:hover:not(:disabled) {
    color: var(--text);
    background: var(--surface-hover);
  }

  &:disabled {
    opacity: 0.3;
  }
}

.kl__tool--remove:hover:not(:disabled) {
  color: var(--danger);
  background: var(--danger-soft);
}

.kl__empty {
  padding: 7px 10px;
  font-size: 0.8125rem;
  color: var(--text-faint);
  background: var(--surface);
  border: 1px dashed var(--border);
  border-radius: var(--r-sm);
}

.kl__add {
  width: 100%;
  min-height: 38px;
  padding: 0 10px;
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

  &:disabled {
    opacity: 0.55;
  }
}
</style>
