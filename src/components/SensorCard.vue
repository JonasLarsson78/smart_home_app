<script setup lang="ts">
import { computed } from 'vue'
import type { Sensor } from '@/api'
import { batteryFill, batterySeverity, batteryText, isBatteryLow } from '@/stores/sensors'
import { celsius, percent, relative } from '@/utils/format'
import MeterBar from './charts/MeterBar.vue'
import AppIcon from './ui/AppIcon.vue'

const props = defineProps<{ sensor: Sensor }>()

const severity = computed(() => batterySeverity(props.sensor))
const batteryLow = computed(() => isBatteryLow(props.sensor))
const battery = computed(() => batteryText(props.sensor))
const fill = computed(() => batteryFill(props.sensor))
</script>

<template>
  <article class="sc">
    <RouterLink class="sc__link" :to="{ name: 'sensor', params: { sid: sensor.id } }">
      <span class="sr-only">Öppna {{ sensor.name }}</span>
    </RouterLink>

    <header class="sc__head">
      <h3 class="sc__name">{{ sensor.name }}</h3>
      <AppIcon class="sc__chev" name="chevron-right" :size="16" />
    </header>

    <!-- Temperaturen är det man kommer för: störst, proportionella siffror.
         Talet bär textfärg; den färgade ikonen intill bär identiteten. -->
    <p class="sc__temp">
      <AppIcon class="sc__temp-mark" name="thermometer" :size="17" />
      {{ celsius(sensor.temperature) }}
    </p>

    <dl class="sc__rows">
      <div class="sc__row">
        <dt><AppIcon name="droplet" :size="14" /> Luftfuktighet</dt>
        <dd class="num">{{ percent(sensor.humidity) }}</dd>
      </div>

      <div class="sc__row">
        <dt><AppIcon name="battery" :size="14" /> Batteri</dt>
        <dd class="sc__battery">
          <!-- Statusfärgen följs alltid av nivån i text, aldrig färg ensam. -->
          <span :class="{ 'sc__battery--low': batteryLow }">{{ battery }}</span>
        </dd>
      </div>
    </dl>

    <MeterBar :value="fill" :severity="severity" :label="`Batteri ${sensor.name}: ${battery}`" />

    <p class="sc__foot">Uppdaterad {{ relative(sensor.updatedAt) }}</p>
  </article>
</template>

<style scoped lang="scss">
.sc {
  @include card;

  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-4);
  min-width: 0;

  &:hover {
    border-color: var(--border-strong);
  }

  &:has(.sc__link:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.sc__link {
  position: absolute;
  inset: 0;
  border-radius: inherit;

  &:focus-visible {
    outline: none;
  }
}

.sc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
}

.sc__name {
  @include truncate;

  font-size: 0.9375rem;
  font-weight: 600;
}

.sc__chev {
  color: var(--text-faint);
}

.sc__temp {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: 2.125rem;
  font-weight: 650;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: var(--text);
}

.sc__temp-mark {
  color: var(--temp);
}

.sc__rows {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: var(--sp-1);
}

.sc__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  font-size: 0.8125rem;

  dt {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
  }

  dd {
    font-weight: 550;
  }
}

.sc__battery--low {
  color: var(--status-warning);
}

.sc__foot {
  margin-top: 2px;
  font-size: 0.75rem;
  color: var(--text-faint);
}
</style>
