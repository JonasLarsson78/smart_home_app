<script setup lang="ts">
import { computed } from 'vue'
import { useTheme, type ThemeChoice } from '@/composables/useTheme'
import AppIcon from '../ui/AppIcon.vue'
import type { IconName } from '../ui/icons'

const { choice, set } = useTheme()

const options: Array<{ value: ThemeChoice; label: string; icon: IconName }> = [
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'dark', label: 'Mörkt', icon: 'moon' },
  { value: 'light', label: 'Ljust', icon: 'sun' },
]

const current = computed(() => options.find((o) => o.value === choice.value) ?? options[0])
</script>

<template>
  <div class="tt" role="radiogroup" aria-label="Färgtema">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="tt__btn"
      :class="{ 'tt__btn--on': choice === o.value }"
      role="radio"
      :aria-checked="choice === o.value"
      :title="o.label"
      @click="set(o.value)"
    >
      <AppIcon :name="o.icon" :size="15" />
      <span class="sr-only">{{ o.label }}</span>
    </button>
    <span class="sr-only">Valt: {{ current.label }}</span>
  </div>
</template>

<style scoped lang="scss">
.tt {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-full);
}

.tt__btn {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  inline-size: 32px;
  block-size: 30px;
  color: var(--text-faint);
  border-radius: var(--r-full);

  &:hover {
    color: var(--text);
  }
}

.tt__btn--on {
  color: var(--text);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
</style>
