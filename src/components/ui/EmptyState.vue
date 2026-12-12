<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

withDefaults(defineProps<{ icon?: IconName; title: string; hint?: string }>(), { icon: 'plug' })
</script>

<template>
  <div class="empty">
    <AppIcon :name="icon" :size="26" />
    <p class="empty__title">{{ title }}</p>
    <p v-if="hint" class="empty__hint">{{ hint }}</p>
    <div class="empty__action"><slot /></div>
  </div>
</template>

<style scoped lang="scss">
.empty {
  @include card;

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-6) var(--sp-4);
  text-align: center;
  color: var(--text-faint);
}

.empty__title {
  font-size: 0.9375rem;
  font-weight: 550;
  color: var(--text);
}

.empty__hint {
  max-width: 34ch;
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.empty__action:not(:empty) {
  margin-top: var(--sp-2);
}
</style>
