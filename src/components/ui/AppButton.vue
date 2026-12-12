<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'sm' | 'md'
    icon?: IconName
    loading?: boolean
    disabled?: boolean
    type?: 'button' | 'submit'
    /** Fyller hela bredden – används i ark på mobilen. */
    block?: boolean
  }>(),
  { variant: 'secondary', size: 'md', loading: false, disabled: false, type: 'button', block: false },
)
</script>

<template>
  <button
    :type="type"
    class="btn"
    :class="[`btn--${variant}`, `btn--${size}`, { 'btn--block': block, 'btn--loading': loading }]"
    :disabled="disabled || loading"
    :aria-busy="loading"
  >
    <AppIcon v-if="icon" :name="icon" :size="size === 'sm' ? 15 : 17" />
    <span class="btn__label"><slot /></span>
  </button>
</template>

<style scoped lang="scss">
.btn {
  @include focus-ring;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border-radius: var(--r-sm);
  font-weight: 550;
  white-space: nowrap;
  border: 1px solid transparent;

  @include motion-safe {
    transition:
      background-color 0.14s var(--ease),
      border-color 0.14s var(--ease),
      color 0.14s var(--ease);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.btn--md {
  min-height: 40px;
  padding: 0 15px;
  font-size: 0.875rem;
}

.btn--sm {
  min-height: 32px;
  padding: 0 11px;
  font-size: 0.8125rem;
}

.btn--block {
  width: 100%;
}

.btn--primary {
  color: var(--accent-contrast);
  background: var(--accent);

  &:hover:not(:disabled) {
    background: var(--accent-hover);
  }
}

.btn--secondary {
  color: var(--text);
  background: var(--surface-2);
  border-color: var(--border);

  &:hover:not(:disabled) {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }
}

.btn--ghost {
  color: var(--text-muted);

  &:hover:not(:disabled) {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.btn--danger {
  color: var(--danger);
  background: var(--danger-soft);
  border-color: transparent;

  &:hover:not(:disabled) {
    color: #fff;
    background: var(--danger);
  }
}

.btn--loading {
  @include motion-safe {
    animation: btn-pulse 1s ease-in-out infinite;
  }
}

@keyframes btn-pulse {
  50% {
    opacity: 0.6;
  }
}
</style>
