<script setup lang="ts">
/**
 * Lampor.
 *
 * Lamporna läggs till i Govee-appen och hämtas av API:t var tionde minut –
 * frontend kan bara visa, döpa om och styra. "Uppdatera" hämtar nya nu.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { ApiError, type Light } from '@/api'
import { useLightsStore } from '@/stores/lights'
import { useToastStore } from '@/stores/toasts'
import LightCard from '@/components/lights/LightCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppSheet from '@/components/ui/AppSheet.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FormField from '@/components/ui/FormField.vue'

const lights = useLightsStore()
const toasts = useToastStore()

onMounted(() => void lights.load())

const offline = computed(() => lights.items.filter((l) => l.online === false).length)

/* --------------------------------------------------------------- namnbyte */

const renaming = ref<Light | null>(null)
const newName = ref('')
const saving = ref(false)
const formError = ref<string | null>(null)

watch(renaming, (l) => {
  newName.value = l?.name ?? ''
  formError.value = null
})

async function saveName() {
  const target = renaming.value
  const name = newName.value.trim()
  if (!target) return
  if (!name) {
    formError.value = 'Namnet kan inte vara tomt.'
    return
  }

  saving.value = true
  try {
    await lights.rename(target.id, name)
    renaming.value = null
    toasts.success('Lampan fick ett nytt namn.')
  } catch (err) {
    // 409 betyder att namnet redan används – det hör hemma i formuläret.
    formError.value = err instanceof ApiError ? err.message : 'Kunde inte spara.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="page stack">
    <header class="head">
      <div>
        <h1 class="head__title">Lampor</h1>
        <p class="head__sub">
          {{ lights.onCount }} av {{ lights.items.length }} tända.
          Lamporna läggs till i Govee-appen och hämtas automatiskt.
        </p>
      </div>
      <AppButton icon="refresh" size="sm" :loading="lights.loading" @click="lights.sync()">
        Uppdatera
      </AppButton>
    </header>

    <p v-if="lights.error" class="error" role="alert">
      <AppIcon name="alert" :size="17" />
      <span>{{ lights.error }}</span>
    </p>

    <p v-else-if="offline" class="warn" role="status">
      <AppIcon name="wifi-off" :size="17" />
      <span>
        {{ offline }} {{ offline === 1 ? 'lampa är' : 'lampor är' }} inte anslutna
        och går inte att styra.
      </span>
    </p>

    <p v-if="lights.loading && !lights.loaded" class="loading">Hämtar lampor…</p>

    <div v-else-if="lights.items.length" class="grid">
      <LightCard
        v-for="l in lights.items"
        :key="l.id"
        :light="l"
        @rename="renaming = $event"
      />
    </div>

    <EmptyState
      v-else-if="!lights.loading"
      icon="lamp"
      title="Inga lampor"
      hint="Lägg till lampan i Govee-appen, så hämtar API:t den automatiskt. Tryck på Uppdatera för att hämta nu."
    />

    <AppSheet :open="renaming !== null" title="Byt namn på lampan" @close="renaming = null">
      <form @submit.prevent="saveName">
        <FormField v-slot="{ id }" label="Namn">
          <input :id="id" v-model="newName" type="text" required />
        </FormField>
        <p v-if="formError" class="sheet-error" role="alert">{{ formError }}</p>
      </form>

      <template #footer>
        <AppButton variant="ghost" @click="renaming = null">Avbryt</AppButton>
        <AppButton variant="primary" :loading="saving" @click="saveName">Spara</AppButton>
      </template>
    </AppSheet>
  </div>
</template>

<style scoped lang="scss">
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
}

.head__title {
  @include down(lg) {
    @include visually-hidden;
  }
}

.head__sub {
  max-width: 56ch;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.error,
.warn {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  border-radius: var(--r-md);

  svg {
    flex: none;
    margin-block-start: 1px;
  }
}

.error {
  background: var(--danger-soft);
  border: 1px solid var(--danger);

  svg {
    color: var(--danger);
  }
}

.warn {
  background: var(--warn-soft);
  border: 1px solid color-mix(in oklab, var(--status-warning) 45%, transparent);

  svg {
    color: var(--status-warning);
  }
}

.loading {
  padding: var(--sp-6);
  text-align: center;
  color: var(--text-faint);
  font-size: 0.875rem;
}

.grid {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: 1fr;

  @include up(md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.sheet-error {
  margin-top: var(--sp-2);
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
