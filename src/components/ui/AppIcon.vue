<script setup lang="ts">
/**
 * Inline-ikoner. Ett ikonbibliotek skulle lägga på en dependency för ~25
 * streckfigurer; dessa ritas i currentColor och ärver textfärgen.
 */
import { computed } from 'vue'
import { ICON_PATHS, type IconName } from './icons'

const props = withDefaults(
  defineProps<{ name: IconName; size?: number | string; filled?: boolean }>(),
  { size: 20, filled: false },
)

const d = computed(() => ICON_PATHS[props.name] ?? [])
</script>

<template>
  <svg
    class="icon"
    :class="{ 'icon--filled': filled }"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(p, i) in d" :key="i" :d="p" />
  </svg>
</template>

<style scoped lang="scss">
.icon {
  flex: none;

  path {
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
}

.icon--filled path {
  fill: currentColor;
  fill-opacity: 0.16;
}
</style>
