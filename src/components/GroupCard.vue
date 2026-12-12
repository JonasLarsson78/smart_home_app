<script setup lang="ts">
import { computed } from 'vue'
import type { Group } from '@/api'
import { useDevicesStore } from '@/stores/devices'
import { groupColorStyle } from '@/utils/groupColors'
import GroupIcon from './GroupIcon.vue'
import PowerSwitch from './ui/PowerSwitch.vue'

const props = defineProps<{ group: Group }>()

const devices = useDevicesStore()

const busy = computed(() => devices.isBusy(`group:${props.group.id}`))
const colorStyle = computed(() => groupColorStyle(props.group))

/** Antal uttag som är på – bara känt när detaljerna följt med. */
const onCount = computed(() => {
  if (!props.group.plugs.length) return null
  return props.group.plugs.filter((p) => p.on === true).length
})

const meta = computed(() => {
  const total = props.group.plugCount
  if (!total) return 'Inga uttag'
  if (onCount.value === null) return `${total} uttag`
  return `${onCount.value} av ${total} uttag på`
})
</script>

<template>
  <article class="gc" :class="{ 'gc--on': group.on === true }">
    <RouterLink class="gc__link" :to="{ name: 'group', params: { gid: group.id } }">
      <span class="sr-only">Öppna {{ group.name }}</span>
    </RouterLink>

    <div class="gc__top">
      <div class="gc__icon" :style="colorStyle" aria-hidden="true">
        <GroupIcon :group="group" :size="18" />
      </div>
      <PowerSwitch
        class="gc__switch"
        :state="group.on"
        :name="group.name"
        :busy="busy"
        :disabled="group.plugCount === 0"
        @toggle="devices.setGroupPower(group.id, 'toggle')"
      />
    </div>

    <div class="gc__text">
      <h3 class="gc__name">{{ group.name }}</h3>
      <p class="gc__meta">{{ meta }}</p>
    </div>
  </article>
</template>

<style scoped lang="scss">
.gc {
  @include card;

  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  padding: var(--sp-4);
  min-width: 0;

  @include motion-safe {
    transition:
      border-color 0.16s var(--ease),
      background-color 0.16s var(--ease);
  }

  &:hover {
    border-color: var(--border-strong);
  }

  &:has(.gc__link:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.gc--on {
  border-color: color-mix(in oklab, var(--on) 35%, var(--border));
  background: linear-gradient(160deg, var(--on-soft), transparent 60%), var(--surface);
}

.gc__link {
  position: absolute;
  inset: 0;
  border-radius: inherit;

  &:focus-visible {
    outline: none;
  }
}

.gc__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
}

.gc__icon {
  display: grid;
  place-items: center;
  inline-size: 36px;
  block-size: 36px;
  /* Gruppens egen färg när den är satt, annars dämpad standard.
     `-safe` är den ljushetsklämda varianten – se .gcolor i global.scss. */
  color: var(--group-color-safe, var(--text-faint));
  background: var(--surface-2);
  border-radius: var(--r-sm);
}

/* På-läget bär kortets tonplatta och reglaget; har gruppen en egen färg
   behåller ikonen den så personaliseringen inte försvinner. */
.gc--on .gc__icon {
  color: var(--group-color-safe, var(--on));
  background: color-mix(in oklab, var(--group-color-safe, var(--on)) 16%, transparent);
}

.gc__switch {
  position: relative;
  z-index: 1;
}

.gc__name {
  @include truncate;

  font-size: 1rem;
  font-weight: 600;
}

.gc__meta {
  font-size: 0.8125rem;
  color: var(--text-muted);
}
</style>
