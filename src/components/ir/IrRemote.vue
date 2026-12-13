<script setup lang="ts">
/**
 * Fjärrkontroll för en IR-apparat.
 *
 * Knappar, aldrig en växlare: IR skickar bara signaler och API:t vet inte om
 * apparaten är på. En växlare hade påstått ett läge som ingen känner till.
 */
import { computed } from 'vue'
import type { IrDevice } from '@/api'
import { useIrStore } from '@/stores/ir'
import { categoryInfo } from '@/utils/irKeys'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ device: IrDevice }>()

const ir = useIrStore()

const info = computed(() => categoryInfo(props.device.category))
const id = computed(() => props.device.id)

const busy = (key: string) => ir.isSending(`${id.value}:${key}`)
</script>

<template>
  <div class="rc">
    <!-- Av och på är två separata knappar, inte en växlare. -->
    <div class="rc__row rc__row--power">
      <button
        type="button"
        class="rc__btn rc__btn--on"
        :disabled="busy('power-on')"
        @click="ir.power(id, 'on')"
      >
        <AppIcon name="power" :size="17" />
        Starta
      </button>
      <button
        type="button"
        class="rc__btn"
        :disabled="busy('power-off')"
        @click="ir.power(id, 'off')"
      >
        <AppIcon name="power" :size="17" />
        Stäng av
      </button>
    </div>

    <div class="rc__row">
      <button type="button" class="rc__btn" :disabled="busy('menu')" @click="ir.pressKey(id, 'menu')">
        <AppIcon name="menu" :size="16" />
        Meny
      </button>
      <button type="button" class="rc__btn" :disabled="busy('back')" @click="ir.pressKey(id, 'back')">
        <AppIcon name="arrow-left" :size="16" />
        Tillbaka
      </button>
    </div>

    <!-- Styrkorset: pilar runt OK, som på en riktig fjärrkontroll. -->
    <div class="rc__pad" role="group" aria-label="Styrkors">
      <button
        type="button"
        class="rc__pad-btn rc__pad-btn--up"
        aria-label="Upp"
        :disabled="busy('dir-up')"
        @click="ir.direction(id, 'up')"
      >
        <AppIcon name="chevron-up" :size="20" />
      </button>
      <button
        type="button"
        class="rc__pad-btn rc__pad-btn--left"
        aria-label="Vänster"
        :disabled="busy('dir-left')"
        @click="ir.direction(id, 'left')"
      >
        <AppIcon name="chevron-left" :size="20" />
      </button>
      <button
        type="button"
        class="rc__pad-btn rc__pad-btn--ok"
        :disabled="busy('ok')"
        @click="ir.pressKey(id, 'ok')"
      >
        OK
      </button>
      <button
        type="button"
        class="rc__pad-btn rc__pad-btn--right"
        aria-label="Höger"
        :disabled="busy('dir-right')"
        @click="ir.direction(id, 'right')"
      >
        <AppIcon name="chevron-right" :size="20" />
      </button>
      <button
        type="button"
        class="rc__pad-btn rc__pad-btn--down"
        aria-label="Ner"
        :disabled="busy('dir-down')"
        @click="ir.direction(id, 'down')"
      >
        <AppIcon name="chevron-down" :size="20" />
      </button>
    </div>

    <div class="rc__row">
      <button
        type="button"
        class="rc__btn"
        aria-label="Sänk volymen"
        :disabled="busy('vol-')"
        @click="ir.volume(id, -1)"
      >
        <AppIcon name="minus" :size="17" />
        Volym
      </button>
      <button
        type="button"
        class="rc__btn"
        aria-label="Ljud av"
        :disabled="busy('mute')"
        @click="ir.pressKey(id, 'mute')"
      >
        <AppIcon name="volume-off" :size="17" />
      </button>
      <button
        type="button"
        class="rc__btn"
        aria-label="Höj volymen"
        :disabled="busy('vol+')"
        @click="ir.volume(id, 1)"
      >
        <AppIcon name="plus" :size="17" />
        Volym
      </button>
    </div>

    <!-- Spela och paus bara där det finns något att spela upp. -->
    <div v-if="info.hasTransport" class="rc__row">
      <button type="button" class="rc__btn" :disabled="busy('play')" @click="ir.pressKey(id, 'play')">
        <AppIcon name="play" :size="16" />
        Spela
      </button>
      <button
        type="button"
        class="rc__btn"
        :disabled="busy('pause')"
        @click="ir.pressKey(id, 'pause')"
      >
        <AppIcon name="pause" :size="16" />
        Paus
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.rc {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.rc__row {
  display: flex;
  gap: var(--sp-2);

  > * {
    flex: 1;
  }
}

.rc__btn {
  @include focus-ring(-2px);

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  /* 44px träffyta – en fjärrkontroll används med tummen. */
  min-height: 44px;
  padding: 0 12px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  @include motion-safe {
    transition:
      background-color 0.12s var(--ease),
      border-color 0.12s var(--ease);
  }

  &:hover:not(:disabled) {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }

  &:active:not(:disabled) {
    background: var(--accent-soft);
  }

  &:disabled {
    opacity: 0.45;
    cursor: progress;
  }
}

.rc__btn--on {
  color: var(--on);
  border-color: color-mix(in oklab, var(--on) 45%, var(--border));
}

/* Styrkorset ritas som ett 3×3-rutnät så pilarna hamnar runt OK. */
.rc__pad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--sp-2);
  max-inline-size: 260px;
  margin-inline: auto;
  inline-size: 100%;
}

.rc__pad-btn {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  aspect-ratio: 1;
  min-height: 52px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);

  &:hover:not(:disabled) {
    background: var(--surface-hover);
  }

  &:active:not(:disabled) {
    background: var(--accent-soft);
  }

  &:disabled {
    opacity: 0.45;
    cursor: progress;
  }
}

.rc__pad-btn--up {
  grid-column: 2;
  grid-row: 1;
}

.rc__pad-btn--left {
  grid-column: 1;
  grid-row: 2;
}

.rc__pad-btn--ok {
  grid-column: 2;
  grid-row: 2;
  border-radius: var(--r-full);
  border-color: var(--border-strong);
}

.rc__pad-btn--right {
  grid-column: 3;
  grid-row: 2;
}

.rc__pad-btn--down {
  grid-column: 2;
  grid-row: 3;
}
</style>
