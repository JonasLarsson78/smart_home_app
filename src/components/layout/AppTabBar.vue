<script setup lang="ts">
/** Tabbar för mobil. Döljs från lg, där sidomenyn tar över. */
import { useRoute } from 'vue-router'
import AppIcon from '../ui/AppIcon.vue'
import { NAV_ITEMS } from './navItems'

const route = useRoute()

function isActive(item: (typeof NAV_ITEMS)[number]): boolean {
  const name = String(route.name ?? '')
  return name === item.to.name || (item.matches?.includes(name) ?? false)
}
</script>

<template>
  <nav class="tb" aria-label="Huvudnavigation">
    <RouterLink
      v-for="item in NAV_ITEMS"
      :key="item.label"
      class="tb__item"
      :class="{ 'tb__item--on': isActive(item) }"
      :to="item.to"
      :aria-current="isActive(item) ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" :size="21" />
      <span class="tb__label">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped lang="scss">
.tb {
  position: fixed;
  inset-inline: 0;
  inset-block-end: 0;
  z-index: z(tabbar);
  display: flex;
  block-size: calc($tabbar-height + var(--safe-b) + var(--browser-chrome));
  /* Extra höjd för iPhones hemknappsstapel och för webbläsarens eget
     verktygsfält, annars hamnar flikarna under dem. */
  padding-block-end: calc(var(--safe-b) + var(--browser-chrome));
  background: color-mix(in oklab, var(--surface) 88%, transparent);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--border);

  @include up(lg) {
    display: none;
  }
}

.tb__item {
  @include focus-ring(-3px);

  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  color: var(--text-faint);
  text-decoration: none;

  &:hover {
    text-decoration: none;
  }
}

.tb__label {
  @include truncate;

  max-inline-size: 100%;
  padding-inline: 2px;
  font-size: 0.6875rem;
  font-weight: 550;
}

.tb__item--on {
  color: var(--accent);
}
</style>
