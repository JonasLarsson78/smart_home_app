<script setup lang="ts">
/**
 * TV & IR.
 *
 * En fjärrkontroll per apparat. Inget på/av-läge visas någonstans – IR
 * skickar bara signaler och API:t vet inte vad apparaten gör.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { ApiError, type IrDevice } from '@/api'
import { useIrStore } from '@/stores/ir'
import { useToastStore } from '@/stores/toasts'
import IrRemote from '@/components/ir/IrRemote.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppSheet from '@/components/ui/AppSheet.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FormField from '@/components/ui/FormField.vue'
import { categoryInfo } from '@/utils/irKeys'

const ir = useIrStore()
const toasts = useToastStore()

onMounted(() => {
  if (!ir.loaded) void ir.load()
})

const devices = computed(() =>
  ir.items.map((d) => ({ device: d, info: categoryInfo(d.category) })),
)

/* --------------------------------------------------------------- namnbyte */

const renaming = ref<IrDevice | null>(null)
const newName = ref('')
const saving = ref(false)
const formError = ref<string | null>(null)

watch(renaming, (d) => {
  newName.value = d?.name ?? ''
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
    await ir.rename(target.id, name)
    renaming.value = null
    toasts.success('Apparaten fick ett nytt namn.')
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
        <h1 class="head__title">TV &amp; IR</h1>
        <p class="head__sub">
          Apparaterna läggs till i Smart Life-appen och hämtas automatiskt.
          IR skickar bara signaler, så appen kan inte veta om de är på.
        </p>
      </div>
      <AppButton icon="refresh" size="sm" :loading="ir.loading" @click="ir.load()">
        Uppdatera
      </AppButton>
    </header>

    <p v-if="ir.error" class="error" role="alert">
      <AppIcon name="alert" :size="17" />
      <span>{{ ir.error }}</span>
    </p>

    <p v-if="ir.loading && !ir.loaded" class="loading">Hämtar apparater…</p>

    <div v-else-if="devices.length" class="grid">
      <article v-for="{ device, info } in devices" :key="device.id" class="dev">
        <header class="dev__head">
          <span class="dev__icon" aria-hidden="true">
            <AppIcon :name="info.icon" :size="19" />
          </span>

          <span class="dev__names">
            <strong>{{ device.name }}</strong>
            <!-- `product` visas aldrig: texten är på kinesiska. -->
            <small>{{ info.label }}</small>
          </span>

          <button
            type="button"
            class="dev__rename"
            :aria-label="`Byt namn på ${device.name}`"
            @click="renaming = device"
          >
            <AppIcon name="pencil" :size="16" />
          </button>
        </header>

        <IrRemote :device="device" />
      </article>
    </div>

    <EmptyState
      v-else-if="!ir.loading"
      icon="remote"
      title="Inga IR-apparater"
      hint="Lägg till apparaten i Smart Life-appen, så hämtar API:t den automatiskt. Tryck sedan på Uppdatera."
    />

    <AppSheet
      :open="renaming !== null"
      title="Byt namn på apparaten"
      @close="renaming = null"
    >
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

.error {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  background: var(--danger-soft);
  border: 1px solid var(--danger);
  border-radius: var(--r-md);

  svg {
    flex: none;
    color: var(--danger);
    margin-block-start: 1px;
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

.dev {
  @include card;

  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  padding: var(--sp-4);
}

.dev__head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.dev__icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 38px;
  block-size: 38px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: var(--r-sm);
}

.dev__names {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 1rem;
  }

  small {
    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.dev__rename {
  @include focus-ring;
  @include tap-target(38px);

  display: grid;
  place-items: center;
  flex: none;
  color: var(--text-faint);
  border-radius: var(--r-sm);

  &:hover {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.sheet-error {
  margin-top: var(--sp-2);
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
