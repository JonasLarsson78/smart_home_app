<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, type GroupIrMember, type GroupLightInput, type GroupLightMember } from '@/api'
import { useDevicesStore } from '@/stores/devices'
import { useToastStore } from '@/stores/toasts'
import GroupCard from '@/components/GroupCard.vue'
import GroupForm from '@/components/GroupForm.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const devices = useDevicesStore()
const toasts = useToastStore()

/**
 * Bara värden som faktiskt är satta skickas med. Utelämnade fält betyder
 * att lampan behåller sin egen inställning.
 */
function toLightInput(m: GroupLightMember): GroupLightInput {
  if (m.brightness === null && m.color === null && m.kelvin === null) return m.id
  return {
    id: m.id,
    ...(m.brightness !== null ? { brightness: m.brightness } : {}),
    ...(m.color !== null ? { color: m.color } : {}),
    ...(m.kelvin !== null ? { kelvin: m.kelvin } : {}),
  }
}

const formOpen = ref(false)
const saving = ref(false)
const formError = ref<string | null>(null)

async function create(payload: {
  name: string
  plugs: number[]
  icon: string
  color: string
  alexaName: string
  ir: GroupIrMember[]
  lights: GroupLightMember[]
}) {
  saving.value = true
  formError.value = null
  try {
    await devices.createGroup(payload.name, payload.plugs, {
      icon: payload.icon,
      color: payload.color,
      alexaName: payload.alexaName,
      ir: payload.ir.map((m) => ({ id: m.id, on: m.on, off: m.off })),
      lights: payload.lights.map(toLightInput),
    })
    formOpen.value = false
    toasts.success(`Gruppen "${payload.name}" skapades.`)
  } catch (err) {
    // 400 (för långt namn) och 409 (upptaget) hör hemma i formuläret, inte i
    // en notis som försvinner – man ska kunna rätta och försöka igen.
    formError.value = err instanceof ApiError ? err.message : 'Kunde inte skapa gruppen.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="page stack">
    <header class="head">
      <div>
        <h1 class="head__title">Grupper</h1>
        <p class="head__sub">
          En grupp räknas som på så länge något av dess uttag är på.
        </p>
      </div>
      <AppButton
        variant="primary"
        icon="plus"
        size="sm"
        :disabled="!devices.plugs.length"
        @click="formOpen = true"
      >
        Ny grupp
      </AppButton>
    </header>

    <p v-if="devices.loading && !devices.loaded" class="loading">Hämtar grupper…</p>

    <div v-else-if="devices.groups.length" class="grid">
      <GroupCard v-for="g in devices.groups" :key="g.id" :group="g" />
    </div>

    <EmptyState
      v-else
      icon="layers"
      title="Inga grupper än"
      hint="Samla uttag som hör ihop – t.ex. all belysning i vardagsrummet – och styr dem med ett tryck."
    >
      <AppButton
        variant="primary"
        icon="plus"
        :disabled="!devices.plugs.length"
        @click="formOpen = true"
      >
        Skapa din första grupp
      </AppButton>
    </EmptyState>

    <GroupForm
      :open="formOpen"
      :plugs="devices.plugs"
      :saving="saving"
      :submit-error="formError"
      @close="((formOpen = false), (formError = null))"
      @submit="create"
    />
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
  max-width: 52ch;
  font-size: 0.875rem;
  color: var(--text-muted);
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
  grid-template-columns: repeat(2, minmax(0, 1fr));

  @include up(md) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @include up(xl) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
