<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePolling } from '@/composables/usePolling'
import { useAuthStore } from '@/stores/auth'
import { useConnectionStore } from '@/stores/connection'
import { useDevicesStore } from '@/stores/devices'
import { useLightsStore } from '@/stores/lights'
import { useSensorsStore } from '@/stores/sensors'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import AppTabBar from '@/components/layout/AppTabBar.vue'
import AppTopBar from '@/components/layout/AppTopBar.vue'
import ToastStack from '@/components/ui/ToastStack.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ServerDown from '@/components/ServerDown.vue'

const route = useRoute()
const auth = useAuthStore()
const connection = useConnectionStore()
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

/**
 * Servern slutade svara medan appen användes.
 *
 * Visas som en banner i stället för en notis: datan på skärmen är inaktuell
 * tills kontakten är tillbaka, och det måste synas hela tiden – inte i sex
 * sekunder.
 */
const offline = computed(() => auth.isLoggedIn && connection.down)

async function retry() {
  await refreshAll(false)
}
</script>

<template>
  <!--
    Tills sessionen är kontrollerad renderar vue-router ingen vy alls, för
    guarden väntar på svar. Utan det här blev skärmen helt svart så länge –
    i värsta fall tills anropet hann ge timeout.
  -->
  <div v-if="!auth.checked" class="boot">
    <span class="boot__mark" aria-hidden="true"><AppIcon name="bolt" :size="22" /></span>
    <p class="boot__text" role="status">Ansluter…</p>
  </div>

  <div v-else class="app">
    <AppSidebar v-if="chrome" />

    <div class="app__main">
      <AppTopBar v-if="chrome" :refreshing="refreshing" @refresh="refreshNow" />

      <div v-if="chrome && offline" class="app__offline">
        <ServerDown variant="banner" :retrying="refreshing" @retry="retry" />
      </div>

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

.boot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--sp-3);
  min-block-size: 100dvh;
  background: var(--bg);
}

.boot__mark {
  display: grid;
  place-items: center;
  inline-size: 48px;
  block-size: 48px;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-md);

  @include motion-safe {
    animation: boot-pulse 1.4s ease-in-out infinite;
  }
}

.boot__text {
  font-size: 0.875rem;
  color: var(--text-muted);
}

@keyframes boot-pulse {
  50% {
    opacity: 0.45;
  }
}

.app__offline {
  margin: var(--sp-4) var(--sp-4) 0;

  @include up(md) {
    margin-inline: var(--sp-6);
  }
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
