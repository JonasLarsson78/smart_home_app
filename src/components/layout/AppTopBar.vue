<script setup lang="ts">
/** Topprad för mobil: titel, bakåt på detaljsidor och manuell uppdatering. */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../ui/AppIcon.vue'
import ThemeToggle from './ThemeToggle.vue'

const props = defineProps<{ refreshing?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()

const route = useRoute()
const router = useRouter()

const title = computed(() => (route.meta.title as string | undefined) ?? 'Hemmet')
const backTo = computed(() => route.meta.back as string | undefined)

function goBack() {
  // Föredrar historiken så att scrollpositionen i listan behålls.
  if (window.history.state?.back) router.back()
  else if (backTo.value) router.push({ name: backTo.value })
  else router.push({ name: 'dashboard' })
}
</script>

<template>
  <header class="tbar">
    <button v-if="backTo" type="button" class="tbar__icon" aria-label="Tillbaka" @click="goBack">
      <AppIcon name="chevron-left" :size="20" />
    </button>
    <span v-else class="tbar__mark" aria-hidden="true"><AppIcon name="bolt" :size="16" /></span>

    <h1 class="tbar__title">{{ title }}</h1>

    <ThemeToggle />

    <button
      type="button"
      class="tbar__icon"
      :class="{ 'tbar__icon--spin': props.refreshing }"
      aria-label="Uppdatera"
      :aria-busy="props.refreshing"
      @click="emit('refresh')"
    >
      <AppIcon name="refresh" :size="18" />
    </button>
  </header>
</template>

<style scoped lang="scss">
.tbar {
  position: sticky;
  inset-block-start: 0;
  z-index: z(topbar);
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  min-block-size: $topbar-height;
  padding: var(--sp-2) var(--sp-3);
  padding-block-start: calc(var(--sp-2) + var(--safe-t));
  background: color-mix(in oklab, var(--bg) 85%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);

  @include up(lg) {
    display: none;
  }
}

.tbar__title {
  @include truncate;

  flex: 1;
  font-size: 1.0625rem;
  font-weight: 650;
}

.tbar__mark {
  display: grid;
  place-items: center;
  inline-size: 32px;
  block-size: 32px;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-sm);
}

.tbar__icon {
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

.tbar__icon--spin svg {
  @include motion-safe {
    animation: tbar-spin 0.9s linear infinite;
  }
}

@keyframes tbar-spin {
  to {
    rotate: 360deg;
  }
}
</style>
