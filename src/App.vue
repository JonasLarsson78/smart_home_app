<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { usePolling } from '@/composables/usePolling'
import { useDevicesStore } from '@/stores/devices'
import { useSensorsStore } from '@/stores/sensors'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import AppTabBar from '@/components/layout/AppTabBar.vue'
import AppTopBar from '@/components/layout/AppTopBar.vue'
import ToastStack from '@/components/ui/ToastStack.vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const devices = useDevicesStore()
const sensors = useSensorsStore()

async function refreshAll(silent = true) {
  await Promise.all([devices.load(silent), sensors.load(silent)])
}

onMounted(() => void refreshAll(false))

// Uppdaterar i bakgrunden, men pausar när fliken är dold – varje hämtning
// frågar alla uttag över wifi.
const { refreshNow } = usePolling(() => refreshAll(true), { intervalMs: 30_000 })

const refreshing = computed(() => devices.loading || sensors.loading)

/** Token-fel kan inte lösas i appen, så det får en egen permanent banner. */
const authError = computed(() => devices.authFailed)
</script>

<template>
  <div class="app">
    <AppSidebar />

    <div class="app__main">
      <AppTopBar :refreshing="refreshing" @refresh="refreshNow" />

      <p v-if="authError" class="app__auth" role="alert">
        <AppIcon name="alert" :size="17" />
        <span>
          API:t avvisade token (401). Kontrollera <code>SMART_HOME_API_TOKEN</code> i
          <code>.env.local</code> och starta om dev-servern.
        </span>
      </p>

      <main class="app__content">
        <RouterView v-slot="{ Component }">
          <Transition name="fade" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <AppTabBar />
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

.app__content {
  flex: 1;
  /* Innehållet får aldrig hamna bakom tabbaren. */
  padding-block-end: calc($tabbar-height + var(--safe-b) + var(--sp-4));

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
