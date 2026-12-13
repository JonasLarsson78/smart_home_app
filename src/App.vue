<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePolling } from '@/composables/usePolling'
import { useAuthStore } from '@/stores/auth'
import { useDevicesStore } from '@/stores/devices'
import { useLightsStore } from '@/stores/lights'
import { useSensorsStore } from '@/stores/sensors'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import AppTabBar from '@/components/layout/AppTabBar.vue'
import AppTopBar from '@/components/layout/AppTopBar.vue'
import ToastStack from '@/components/ui/ToastStack.vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const route = useRoute()
const auth = useAuthStore()
const devices = useDevicesStore()
const lights = useLightsStore()
const sensors = useSensorsStore()

/** Inloggningsvyn ritar sitt eget skal – ingen sidomeny, ingen tabbar. */
const chrome = computed(() => !route.meta.public)

async function refreshAll(silent = true) {
  // Utan session svarar proxyn 401; att fråga ändå ger bara brus.
  if (!auth.isLoggedIn) return
  // Lampstoren har en egen spärr på 10 sekunder – Govee har en dygnskvot.
  await Promise.all([devices.load(silent), sensors.load(silent), lights.load(true)])
}

// Hämtar så fort sessionen finns – och igen efter en ny inloggning.
watch(
  () => auth.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) void refreshAll(false)
  },
  { immediate: true },
)

// Uppdaterar i bakgrunden, men pausar när fliken är dold – varje hämtning
// frågar alla uttag över wifi.
const { refreshNow } = usePolling(() => refreshAll(true), { intervalMs: 30_000 })

const refreshing = computed(() => devices.loading || sensors.loading)

/** Token-fel kan inte lösas i appen, så det får en egen permanent banner. */
const authError = computed(() => devices.authFailed)
</script>

<template>
  <div class="app">
    <AppSidebar v-if="chrome" />

    <div class="app__main">
      <AppTopBar v-if="chrome" :refreshing="refreshing" @refresh="refreshNow" />

      <p v-if="chrome && authError" class="app__auth" role="alert">
        <AppIcon name="alert" :size="17" />
        <span>
          API:t nekade behörighet. Ditt konto saknar rättighet till den här
          åtgärden – ett utgånget token loggar i stället ut dig automatiskt.
        </span>
      </p>

      <main class="app__content" :class="{ 'app__content--bare': !chrome }">
        <RouterView v-slot="{ Component }">
          <Transition name="fade" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <AppTabBar v-if="chrome" />
    <ToastStack />
  </div>
</template>

<style scoped lang="scss">
.app {
  display: flex;
  min-block-size: 100dvh;
}

.app__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0; /* annars sprängs grid-barn ut ur flex-föräldern */
}

.app__content--bare {
  /* Inloggningsvyn centrerar sig själv och ska inte ha plats för tabbaren. */
  padding-block-end: 0;
}

.app__content {
  flex: 1;
  /* Innehållet får aldrig hamna bakom tabbaren. */
  padding-block-end: calc(
    #{$tabbar-height} + var(--safe-b) + var(--browser-chrome) + var(--sp-4)
  );

  @include up(lg) {
    padding-block-end: var(--sp-6);
  }
}

.app__auth {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  margin: var(--sp-4) var(--sp-4) 0;
  padding: var(--sp-3);
  font-size: 0.8125rem;
  color: var(--text);
  background: var(--danger-soft);
  border: 1px solid var(--danger);
  border-radius: var(--r-md);

  svg {
    color: var(--danger);
    margin-block-start: 1px;
  }

  code {
    padding: 1px 5px;
    font-size: 0.75rem;
    background: var(--surface-2);
    border-radius: var(--r-xs);
  }

  @include up(md) {
    margin-inline: var(--sp-6);
  }
}
</style>
