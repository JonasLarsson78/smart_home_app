<script setup lang="ts">
import { computed } from 'vue'
import type { Plug } from '@/api'
import { useDevicesStore } from '@/stores/devices'
import { watt as fmtWatt } from '@/utils/format'
import AppIcon from './ui/AppIcon.vue'
import PowerSwitch from './ui/PowerSwitch.vue'

const props = defineProps<{ plug: Plug }>()

const devices = useDevicesStore()

const busy = computed(() => devices.isBusy(`plug:${props.plug.id}`))
const offline = computed(() => props.plug.online === false)

const stateText = computed(() => {
  if (offline.value) return 'Offline'
  if (props.plug.on === true) return 'På'
  if (props.plug.on === false) return 'Av'
  return 'Okänt läge'
})
</script>

<template>
  <article class="pc" :class="{ 'pc--on': plug.on === true && !offline, 'pc--offline': offline }">
    <!-- Länken täcker kortet; reglaget ligger ovanpå med egen träffyta. -->
    <RouterLink class="pc__link" :to="{ name: 'plug', params: { id: plug.id } }">
      <span class="sr-only">Öppna {{ plug.name }}</span>
    </RouterLink>

    <div class="pc__icon" aria-hidden="true">
      <AppIcon :name="offline ? 'wifi-off' : 'plug'" :size="19" />
    </div>

    <div class="pc__text">
      <h3 class="pc__name">{{ plug.name }}</h3>
      <p class="pc__meta">
        <span class="pc__state">{{ stateText }}</span>
        <template v-if="plug.watt !== null && !offline">
          <span class="pc__sep" aria-hidden="true">·</span>
          <span class="num">{{ fmtWatt(plug.watt) }}</span>
        </template>
      </p>
    </div>

    <PowerSwitch
      class="pc__switch"
      :state="offline ? null : plug.on"
      :name="plug.name"
      :busy="busy"
      @toggle="devices.setPlugPower(plug.id, 'toggle')"
    />
  </article>
</template>

<style scoped lang="scss">
.pc {
  @include card;

  position: relative;
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  min-width: 0;

  @include motion-safe {
    transition:
      border-color 0.16s var(--ease),
      background-color 0.16s var(--ease);
  }

  &:hover {
    border-color: var(--border-strong);
  }

  /* Fokus på den täckande länken ska rama in hela kortet. */
  &:has(.pc__link:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.pc--on {
  border-color: color-mix(in oklab, var(--on) 35%, var(--border));
  background: linear-gradient(to right, var(--on-soft), transparent 55%), var(--surface);
}

.pc--offline {
  opacity: 0.7;
}

.pc__link {
  position: absolute;
  inset: 0;
  border-radius: inherit;

  &:focus-visible {
    outline: none;
  }
}

.pc__icon {
  display: grid;
  place-items: center;
  inline-size: 36px;
  block-size: 36px;
  color: var(--text-faint);
  background: var(--surface-2);
  border-radius: var(--r-sm);
}

.pc--on .pc__icon {
  color: var(--on);
  background: var(--on-soft);
}

.pc__text {
  flex: 1;
  min-width: 0;
}

.pc__name {
  @include truncate;

  font-size: 0.9375rem;
  font-weight: 600;
}

.pc__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.pc--on .pc__state {
  color: var(--on);
  font-weight: 550;
}

.pc__sep {
  color: var(--text-faint);
}

/* Ovanför den täckande länken, annars går reglaget inte att trycka på. */
.pc__switch {
  position: relative;
  z-index: 1;
}
</style>
