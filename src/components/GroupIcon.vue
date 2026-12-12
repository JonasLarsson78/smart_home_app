<script setup lang="ts">
/**
 * Visar en grupps ikon, oavsett om fältet innehåller ett ikonnamn eller en
 * emoji.
 *
 * Fritexten renderas som text via `{{ }}`, aldrig som HTML – fältet kommer
 * från API:t och ska inte kunna injicera markup.
 */
import { computed } from 'vue'
import { groupIconSpec } from '@/utils/groupIcons'
import AppIcon from './ui/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    group: { name: string; icon: string | null }
    size?: number
  }>(),
  { size: 18 },
)

const spec = computed(() => groupIconSpec(props.group))
</script>

<template>
  <AppIcon v-if="spec.kind === 'icon'" :name="spec.name" :size="size" />
  <!-- Emoji skalas mot ikonstorleken så raderna inte hoppar i höjd. -->
  <span
    v-else
    class="gi__emoji"
    :style="{ fontSize: `${size}px`, lineHeight: `${size}px` }"
    aria-hidden="true"
    >{{ spec.text }}</span
  >
</template>

<style scoped lang="scss">
.gi__emoji {
  display: block;
  /* Emoji har egna färger; de ska inte ärva currentColor-tonen. */
  font-family:
    'Apple Color Emoji',
    'Segoe UI Emoji',
    'Noto Color Emoji',
    sans-serif;
  text-align: center;
  /* Hindrar en bred emoji från att tränga ut sin ruta. */
  overflow: hidden;
  white-space: nowrap;
}
</style>
