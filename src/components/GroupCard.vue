<script setup lang="ts">
import { computed } from 'vue'
import type { Group } from '@/api'
import { useDevicesStore } from '@/stores/devices'
import { useToastStore } from '@/stores/toasts'
import { groupColorStyle } from '@/utils/groupColors'
import { describeGroupAction, isIrOnly } from '@/utils/groupAction'
import GroupIcon from './GroupIcon.vue'
import AppIcon from './ui/AppIcon.vue'
import PowerSwitch from './ui/PowerSwitch.vue'

const props = defineProps<{ group: Group }>()

const devices = useDevicesStore()
const toasts = useToastStore()

const busy = computed(() => devices.isBusy(`group:${props.group.id}`))
const colorStyle = computed(() => groupColorStyle(props.group))

/**
 * Utan uttag finns inget läge att växla: IR saknar läge helt, och lampornas
 * läge läses inte i grupplistan. Därför två knappar i stället för växlaren.
 */
const irOnly = computed(() => isIrOnly(props.group))

async function run(action: 'on' | 'off' | 'toggle') {
  const result = await devices.setGroupPower(props.group.id, action)
  const feedback = describeGroupAction(result, props.group.name, action)
  if (feedback) toasts[feedback.kind](feedback.text)
}

/** Antal uttag som är på – bara känt när detaljerna följt med. */
const onCount = computed(() => {
  if (!props.group.plugs.length) return null
  return props.group.plugs.filter((p) => p.on === true).length
})

const meta = computed(() => {
  const plugs = props.group.plugCount
  const ir = props.group.ir.length
  const parts: string[] = []

  if (plugs) {
    parts.push(onCount.value === null ? `${plugs} uttag` : `${onCount.value} av ${plugs} uttag på`)
  }
  if (ir) parts.push(`${ir} ${ir === 1 ? 'IR-apparat' : 'IR-apparater'}`)
  const lamps = props.group.lights.length
  if (lamps) parts.push(`${lamps} ${lamps === 1 ? 'lampa' : 'lampor'}`)

  return parts.length ? parts.join(' · ') : 'Tom grupp'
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
      <!-- Märken så man ser vad gruppen rör utöver uttagen. -->
      <span v-if="group.lights.length" class="gc__badge gc__badge--light" title="Innehåller lampor">
        <AppIcon name="lamp" :size="15" />
      </span>
      <span v-if="group.ir.length" class="gc__badge" title="Innehåller IR-apparater">
        <AppIcon name="remote" :size="15" />
      </span>

      <PowerSwitch
        v-if="!irOnly"
        class="gc__switch"
        :state="group.on"
        :name="group.name"
        :busy="busy"
        :disabled="group.plugCount === 0 && group.ir.length === 0 && group.lights.length === 0"
        @toggle="run('toggle')"
      />
    </div>

    <div class="gc__text">
      <h3 class="gc__name">{{ group.name }}</h3>
      <p class="gc__meta">{{ meta }}</p>
    </div>

    <!-- Inga uttag: inget läge att växla, så två tydliga knappar. -->
    <div v-if="irOnly" class="gc__buttons">
      <button type="button" class="gc__btn gc__btn--on" :disabled="busy" @click="run('on')">
        Starta
      </button>
      <button type="button" class="gc__btn" :disabled="busy" @click="run('off')">
        Stäng av
      </button>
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

.gc__badge {
  display: grid;
  place-items: center;
  inline-size: 26px;
  block-size: 26px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: var(--r-xs);
}

.gc__badge--light {
  color: var(--on);
  background: var(--on-soft);
}

/* Ovanför den täckande länken, annars går knapparna inte att trycka på. */
.gc__buttons {
  position: relative;
  z-index: 1;
  display: flex;
  gap: var(--sp-2);
}

.gc__btn {
  @include focus-ring(-2px);

  flex: 1;
  min-height: 40px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:hover:not(:disabled) {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }

  &:disabled {
    opacity: 0.5;
    cursor: progress;
  }
}

.gc__btn--on {
  color: var(--on);
  border-color: color-mix(in oklab, var(--on) 45%, var(--border));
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
