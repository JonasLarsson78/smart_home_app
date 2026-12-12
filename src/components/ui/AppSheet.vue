<script setup lang="ts">
/**
 * Dialog som blir ett ark underifrån på mobilen och en centrerad ruta på
 * desktop – samma komponent, för att formulären ska nås lika bekvämt med
 * tummen som med mus.
 */
import { nextTick, onScopeDispose, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
let lastFocused: HTMLElement | null = null

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return

  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }

  // Håller tabb-ordningen inne i dialogen.
  if (event.key === 'Tab' && panel.value) {
    const items = [...panel.value.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null,
    )
    if (!items.length) return

    const first = items[0]
    const last = items[items.length - 1]
    const activeEl = document.activeElement as HTMLElement | null

    if (event.shiftKey && (activeEl === first || !panel.value.contains(activeEl))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && activeEl === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      lastFocused = document.activeElement as HTMLElement | null
      // Hindrar bakgrunden från att scrolla bakom arket.
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      panel.value?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    } else {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKeydown)
      lastFocused?.focus()
      lastFocused = null
    }
  },
)

onScopeDispose(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="sheet" @pointerdown.self="emit('close')">
        <div
          ref="panel"
          class="sheet__panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <header class="sheet__head">
            <h2 class="sheet__title">{{ title }}</h2>
            <button type="button" class="sheet__close" aria-label="Stäng" @click="emit('close')">
              <AppIcon name="close" :size="18" />
            </button>
          </header>

          <div class="sheet__body">
            <slot />
          </div>

          <footer v-if="$slots.footer" class="sheet__foot">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.sheet {
  position: fixed;
  inset: 0;
  z-index: z(modal);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
  background: rgb(0 0 0 / 0.5);
  backdrop-filter: blur(2px);

  @include up(md) {
    align-items: center;
    padding: var(--sp-5);
  }
}

.sheet__panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 88dvh;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  box-shadow: var(--shadow-lg);
  /* Plats för hemknappsstapeln på iPhone. */
  padding-bottom: var(--safe-b);

  @include up(md) {
    max-width: 480px;
    max-height: 84dvh;
    border-radius: var(--r-lg);
    padding-bottom: 0;
  }
}

.sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding: var(--sp-4) var(--sp-4) var(--sp-3);
  border-bottom: 1px solid var(--border);
}

.sheet__title {
  font-size: 1rem;
}

.sheet__close {
  @include focus-ring;
  @include tap-target(38px);

  display: grid;
  place-items: center;
  color: var(--text-muted);
  border-radius: var(--r-sm);

  &:hover {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.sheet__body {
  flex: 1;
  overflow-y: auto;
  padding: var(--sp-4);
}

.sheet__foot {
  display: flex;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4) var(--sp-4);
  border-top: 1px solid var(--border);

  > * {
    flex: 1;
  }

  @include up(md) {
    justify-content: flex-end;

    > * {
      flex: 0 0 auto;
    }
  }
}

@include motion-safe {
  .sheet-enter-active,
  .sheet-leave-active {
    transition: opacity 0.2s var(--ease);

    .sheet__panel {
      transition: translate 0.26s var(--ease);
    }
  }

  .sheet-enter-from,
  .sheet-leave-to {
    opacity: 0;

    .sheet__panel {
      translate: 0 100%;
    }

    @include up(md) {
      .sheet__panel {
        translate: 0 12px;
      }
    }
  }
}
</style>
