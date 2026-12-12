<script setup lang="ts">
/**
 * På/av-reglage för uttag och grupper.
 *
 * Tre lägen, inte två: `null` betyder att uttaget inte svarade. Att visa
 * "okänt" som "av" skulle få någon att trycka på ett uttag som redan är på.
 */
import type { Tri } from '@/api'

const props = withDefaults(
  defineProps<{
    state: Tri
    /** Namnet reglaget styr – används i aria-label. */
    name: string
    busy?: boolean
    disabled?: boolean
    size?: 'md' | 'lg'
  }>(),
  { busy: false, disabled: false, size: 'md' },
)

const emit = defineEmits<{ toggle: [] }>()

function onClick() {
  if (props.busy || props.disabled) return
  emit('toggle')
}
</script>

<template>
  <button
    type="button"
    class="sw"
    :class="[`sw--${size}`, { 'sw--on': state === true, 'sw--unknown': state === null, 'sw--busy': busy }]"
    role="switch"
    :aria-checked="state === true"
    :aria-busy="busy"
    :aria-label="`${name} – ${state === true ? 'på, stäng av' : state === false ? 'av, slå på' : 'okänt läge, slå på'}`"
    :disabled="disabled"
    @click="onClick"
  >
    <span class="sw__track">
      <span class="sw__knob" />
    </span>
  </button>
</template>

<style scoped lang="scss">
.sw {
  @include focus-ring;
  /* Själva reglaget är smalt men träffytan följer WCAG 2.5.5. */
  @include tap-target;

  display: grid;
  place-items: center;
  border-radius: var(--r-full);

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.sw__track {
  position: relative;
  display: block;
  inline-size: 44px;
  block-size: 26px;
  background: var(--surface-hover);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-full);

  @include motion-safe {
    transition:
      background-color 0.18s var(--ease),
      border-color 0.18s var(--ease);
  }
}

.sw--lg .sw__track {
  inline-size: 56px;
  block-size: 32px;
}

.sw__knob {
  position: absolute;
  inset-block-start: 3px;
  inset-inline-start: 3px;
  inline-size: 18px;
  block-size: 18px;
  background: var(--text-muted);
  border-radius: var(--r-full);

  @include motion-safe {
    transition:
      translate 0.18s var(--ease),
      background-color 0.18s var(--ease);
  }
}

.sw--lg .sw__knob {
  inline-size: 24px;
  block-size: 24px;
}

.sw--on .sw__track {
  background: var(--on-soft);
  border-color: var(--on);
}

.sw--on .sw__knob {
  translate: 18px 0;
  background: var(--on);
  box-shadow: 0 0 0 4px var(--on-glow);
}

.sw--lg.sw--on .sw__knob {
  translate: 24px 0;
}

/* Okänt läge: knoppen står i mitten, inte i av-läget. */
.sw--unknown .sw__track {
  border-style: dashed;
}

.sw--unknown .sw__knob {
  translate: 9px 0;
  background: var(--text-faint);
}

.sw--lg.sw--unknown .sw__knob {
  translate: 12px 0;
}

.sw--busy .sw__knob {
  @include motion-safe {
    animation: sw-pulse 0.9s ease-in-out infinite;
  }
}

@keyframes sw-pulse {
  50% {
    opacity: 0.4;
  }
}
</style>
