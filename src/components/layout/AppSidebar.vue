<script setup lang="ts">
/** Navigation för desktop. Döljs under lg, där tabbaren tar över. */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useDevicesStore } from '@/stores/devices'
import { watt as fmtWatt } from '@/utils/format'
import AppIcon from '../ui/AppIcon.vue'
import ThemeToggle from './ThemeToggle.vue'
import { NAV_ITEMS } from './navItems'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const devices = useDevicesStore()

async function logOut() {
  await auth.logout()
  await router.replace({ name: 'login' })
}

function isActive(item: (typeof NAV_ITEMS)[number]): boolean {
  const name = String(route.name ?? '')
  return name === item.to.name || (item.matches?.includes(name) ?? false)
}

const summary = computed(() => {
  const on = devices.plugsOn.length
  const total = devices.plugs.length
  return total ? `${on} av ${total} på` : 'Inga uttag'
})
</script>

<template>
  <aside class="sb">
    <RouterLink class="sb__brand" :to="{ name: 'dashboard' }">
      <span class="sb__mark" aria-hidden="true"><AppIcon name="bolt" :size="17" /></span>
      <span class="sb__brand-text">
        <strong>Hemmet</strong>
        <small>{{ summary }}</small>
      </span>
    </RouterLink>

    <nav class="sb__nav" aria-label="Huvudnavigation">
      <RouterLink
        v-for="item in NAV_ITEMS"
        :key="item.label"
        class="sb__item"
        :class="{ 'sb__item--on': isActive(item) }"
        :to="item.to"
        :aria-current="isActive(item) ? 'page' : undefined"
      >
        <AppIcon :name="item.icon" :size="18" />
        {{ item.label }}
      </RouterLink>
    </nav>

    <div class="sb__foot">
      <p v-if="devices.totalWatt !== null" class="sb__watt">
        <AppIcon name="bolt" :size="14" />
        <span class="num">{{ fmtWatt(devices.totalWatt) }}</span>
        <span class="sb__watt-label">just nu</span>
      </p>
      <div class="sb__account">
        <ThemeToggle />
        <button
          type="button"
          class="sb__logout"
          :title="`Logga ut${auth.user?.name ? ' (' + auth.user.name + ')' : ''}`"
          :disabled="auth.busy"
          @click="logOut"
        >
          <AppIcon name="power" :size="15" />
          <span class="sr-only">Logga ut</span>
        </button>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.sb {
  display: none;

  @include up(lg) {
    position: sticky;
    top: 0;
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    inline-size: $sidebar-width;
    block-size: 100dvh;
    padding: var(--sp-5) var(--sp-4);
    background: var(--surface);
    border-right: 1px solid var(--border);
  }
}

.sb__brand {
  @include focus-ring;

  display: flex;
  align-items: center;
  gap: var(--sp-3);
  color: var(--text);
  text-decoration: none;
  border-radius: var(--r-sm);

  &:hover {
    text-decoration: none;
  }
}

.sb__mark {
  display: grid;
  place-items: center;
  inline-size: 34px;
  block-size: 34px;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-sm);
}

.sb__brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;

  strong {
    font-size: 0.9375rem;
    font-weight: 650;
  }

  small {
    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.sb__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sb__item {
  @include focus-ring(-2px);

  display: flex;
  align-items: center;
  gap: var(--sp-3);
  min-height: 40px;
  padding: 0 11px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-muted);
  text-decoration: none;
  border-radius: var(--r-sm);

  @include motion-safe {
    transition:
      color 0.14s var(--ease),
      background-color 0.14s var(--ease);
  }

  &:hover {
    color: var(--text);
    background: var(--surface-hover);
    text-decoration: none;
  }
}

.sb__item--on {
  color: var(--text);
  font-weight: 600;
  background: var(--accent-soft);

  svg {
    color: var(--accent);
  }
}

.sb__foot {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  margin-top: auto;
}

.sb__watt {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: var(--sp-2) var(--sp-3);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  svg {
    color: var(--on);
  }
}

.sb__account {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
}

.sb__logout {
  @include focus-ring;
  @include tap-target(34px);

  display: grid;
  place-items: center;
  color: var(--text-faint);
  border-radius: var(--r-sm);

  &:hover:not(:disabled) {
    color: var(--danger);
    background: var(--danger-soft);
  }

  &:disabled {
    opacity: 0.5;
  }
}

.sb__watt-label {
  font-weight: 400;
  color: var(--text-muted);
}
</style>
