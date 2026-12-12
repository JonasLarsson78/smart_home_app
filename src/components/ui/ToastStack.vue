<script setup lang="ts">
import { useToastStore } from '@/stores/toasts'
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

const toasts = useToastStore()

const icons: Record<string, IconName> = { info: 'bolt', success: 'check', error: 'alert' }
</script>

<template>
  <!-- role=status + aria-live gör att meddelandet läses upp utan att flytta fokus. -->
  <div class="toasts" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts.items" :key="t.id" class="toast" :class="`toast--${t.kind}`">
        <AppIcon :name="icons[t.kind]" :size="16" />
        <span class="toast__msg">{{ t.message }}</span>
        <button type="button" class="toast__x" aria-label="Dölj" @click="toasts.dismiss(t.id)">
          <AppIcon name="close" :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped lang="scss">
.toasts {
  position: fixed;
  z-index: z(toast);
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  /* På mobilen ligger de ovanför tabbaren, på desktop nere till höger. */
  inset-inline: var(--sp-4);
  inset-block-end: calc(
    #{$tabbar-height} + var(--safe-b) + var(--browser-chrome) + var(--sp-3)
  );
  pointer-events: none;

  @include up(lg) {
    inset-inline: auto var(--sp-5);
    inset-block-end: var(--sp-5);
    max-width: 380px;
  }
}

.toast {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 10px var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-lg);
  pointer-events: auto;
  font-size: 0.875rem;
}

.toast--success {
  color: var(--success);
  border-color: var(--success);
}

.toast--error {
  color: var(--danger);
  border-color: var(--danger);
}

.toast__msg {
  flex: 1;
  color: var(--text);
}

.toast__x {
  @include focus-ring;
  @include tap-target(30px);

  display: grid;
  place-items: center;
  color: var(--text-faint);
  border-radius: var(--r-xs);

  &:hover {
    color: var(--text);
  }
}

@include motion-safe {
  .toast-enter-active,
  .toast-leave-active {
    transition:
      opacity 0.2s var(--ease),
      translate 0.2s var(--ease);
  }

  .toast-enter-from,
  .toast-leave-to {
    opacity: 0;
    translate: 0 8px;
  }

  .toast-leave-active {
    position: absolute;
  }
}
</style>
