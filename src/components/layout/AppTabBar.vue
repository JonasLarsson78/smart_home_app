<script setup lang="ts">
/**
 * Tabbar för mobil. Döljs från lg, där sidomenyn tar över.
 *
 * Fyra flikar plus "Mer". Appen har fler sidor än vad en telefon rymmer som
 * flikar – vid sex eller fler blir etiketterna oläsliga – så resten ligger i
 * ett ark bakom "Mer" i stället för att gömmas under Inställningar.
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '../ui/AppIcon.vue'
import AppSheet from '../ui/AppSheet.vue'
import { MORE_ITEMS, TAB_ITEMS, matchesRoute, type NavItem } from './navItems'

const route = useRoute()

const routeName = computed(() => String(route.name ?? ''))

const isActive = (item: NavItem) => matchesRoute(item, routeName.value)

/** "Mer" markeras när man står på någon av sidorna bakom den. */
const moreActive = computed(() => MORE_ITEMS.some((i) => matchesRoute(i, routeName.value)))

const moreOpen = ref(false)

// Stäng arket när man navigerat vidare.
watch(routeName, () => {
  moreOpen.value = false
})
</script>

<template>
  <nav class="tb" aria-label="Huvudnavigation">
    <RouterLink
      v-for="item in TAB_ITEMS"
      :key="item.label"
      class="tb__item"
      :class="{ 'tb__item--on': isActive(item) }"
      :to="item.to"
      :aria-current="isActive(item) ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" :size="21" />
      <span class="tb__label">{{ item.label }}</span>
    </RouterLink>

    <button
      type="button"
      class="tb__item"
      :class="{ 'tb__item--on': moreActive }"
      :aria-expanded="moreOpen"
      @click="moreOpen = true"
    >
      <AppIcon name="menu" :size="21" />
      <span class="tb__label">Mer</span>
    </button>
  </nav>

  <AppSheet :open="moreOpen" title="Mer" @close="moreOpen = false">
    <ul class="more">
      <li v-for="item in MORE_ITEMS" :key="item.label">
        <RouterLink
          class="more__link"
          :class="{ 'more__link--on': isActive(item) }"
          :to="item.to"
          :aria-current="isActive(item) ? 'page' : undefined"
        >
          <span class="more__icon" aria-hidden="true">
            <AppIcon :name="item.icon" :size="19" />
          </span>
          <span class="more__label">{{ item.label }}</span>
          <AppIcon class="more__chevron" name="chevron-right" :size="16" />
        </RouterLink>
      </li>
    </ul>
  </AppSheet>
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

/* --------------------------------------------------------------- arket   */

.more {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  list-style: none;
  padding: 0;
  margin: 0;
}

.more__link {
  @include focus-ring(-2px);

  display: flex;
  align-items: center;
  gap: var(--sp-3);
  /* Generös träffyta – det här är navigationen på en telefon. */
  min-height: 56px;
  padding: 0 var(--sp-3);
  color: var(--text);
  text-decoration: none;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);

  &:hover {
    text-decoration: none;
    border-color: var(--border-strong);
  }
}

.more__link--on {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.more__icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 36px;
  block-size: 36px;
  color: var(--text-muted);
  background: var(--surface);
  border-radius: var(--r-sm);
}

.more__link--on .more__icon {
  color: var(--accent);
}

.more__label {
  flex: 1;
  font-size: 0.9375rem;
  font-weight: 550;
}

.more__chevron {
  color: var(--text-faint);
}
</style>
