<script setup lang="ts">
/** Skapa eller ändra en grupp. Medlemslistan ERSÄTTS vid PATCH. */
import { computed, ref, watch } from 'vue'
import type { Group, GroupIrMember, GroupLightMember, Plug } from '@/api'
import { useIrStore } from '@/stores/ir'
import { useLightsStore } from '@/stores/lights'
import { deriveGroupIcon, groupIconSpec } from '@/utils/groupIcons'
import AppButton from './ui/AppButton.vue'
import AppSheet from './ui/AppSheet.vue'
import FormField from './ui/FormField.vue'
import GroupColorPicker from './GroupColorPicker.vue'
import GroupIconPicker from './GroupIconPicker.vue'
import IrGroupEditor from './ir/IrGroupEditor.vue'
import LightGroupEditor from './lights/LightGroupEditor.vue'

const props = defineProps<{
  open: boolean
  plugs: Plug[]
  /** Satt = ändra befintlig grupp, tom = skapa ny. */
  group?: Group | null
  saving?: boolean
  /** Fel från API:t vid sparande, t.ex. upptaget Alexa-namn. */
  submitError?: string | null
}>()

const emit = defineEmits<{
  close: []
  /**
   * `icon` är fritext: ett ikonnamn ("sofa") eller en emoji ("🛋️").
   * `color` är en hexfärg eller tom sträng för standardfärgen.
   * `alexaName` är tom sträng när Alexa-namnet ska tas bort.
   */
  submit: [
    payload: {
      name: string
      plugs: number[]
      icon: string
      color: string
      alexaName: string
      ir: GroupIrMember[]
      lights: GroupLightMember[]
    },
  ]
}>()

const name = ref('')
const selected = ref<number[]>([])
const error = ref<string | null>(null)
const query = ref('')
const icon = ref('')
const color = ref('')
const alexaName = ref('')
const irMembers = ref<GroupIrMember[]>([])
const lightMembers = ref<GroupLightMember[]>([])

const ir = useIrStore()
const lights = useLightsStore()
/** Så länge ingen valt för hand följer ikonen namnet man skriver. */
const iconPickedByHand = ref(false)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = props.group?.name ?? ''
    selected.value = props.group?.plugs.map((p) => p.id) ?? []
    query.value = ''
    error.value = null
    // Gruppen har redan en ikon sparad = valet är gjort en gång.
    iconPickedByHand.value = Boolean(props.group?.icon)
    icon.value = props.group?.icon ?? deriveGroupIcon(name.value)
    color.value = props.group?.color ?? ''
    alexaName.value = props.group?.alexaName ?? ''
    // Kopieras djupt: redigeringen får inte ändra storens grupp direkt.
    irMembers.value = (props.group?.ir ?? []).map((m) => ({ ...m, on: [...m.on], off: [...m.off] }))

    lightMembers.value = (props.group?.lights ?? []).map((m) => ({ ...m }))

    // Apparaterna behövs för att kunna välja bland dem.
    if (!ir.loaded && !ir.loading) void ir.load(true)
    if (!lights.loaded && !lights.loading) void lights.load(true)
  },
)

// Ikonen hänger med medan man skriver namnet på en ny grupp, men slutar
// följa så fort någon valt själv.
watch(name, (next) => {
  if (!iconPickedByHand.value) icon.value = deriveGroupIcon(next)
})

/**
 * Ikonen som visas i färgrutorna. En emoji har egna färger och skulle inte
 * visa färgvalet, så då faller förhandsvisningen tillbaka på en ikon.
 */
const previewIcon = computed(() => {
  const spec = groupIconSpec({ name: name.value, icon: icon.value })
  return spec.kind === 'icon' ? spec.name : 'layers'
})

function pickIcon(next: string) {
  // Tomt fält = tillbaka till gissningen från namnet.
  iconPickedByHand.value = next.trim() !== ''
  icon.value = next
}

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? props.plugs.filter((p) => p.name.toLowerCase().includes(q)) : props.plugs
})

function toggle(id: number) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id]
}

function submit() {
  const trimmed = name.value.trim()
  if (!trimmed) {
    error.value = 'Gruppen behöver ett namn.'
    return
  }
  // En grupp får bestå av enbart IR-apparater eller lampor.
  if (!selected.value.length && !irMembers.value.length && !lightMembers.value.length) {
    error.value = 'Välj minst ett uttag, en IR-apparat eller en lampa.'
    return
  }
  error.value = null
  emit('submit', {
    name: trimmed,
    plugs: selected.value,
    icon: icon.value,
    color: color.value,
    // Tom sträng skickas med: så tas ett befintligt Alexa-namn bort.
    alexaName: alexaName.value.trim(),
    ir: irMembers.value,
    lights: lightMembers.value,
  })
}
</script>

<template>
  <AppSheet
    :open="open"
    :title="group ? `Ändra ${group.name}` : 'Ny grupp'"
    @close="emit('close')"
  >
    <div class="gf">
      <FormField v-slot="{ id }" label="Namn">
        <input :id="id" v-model="name" type="text" placeholder="Kontor" required />
      </FormField>

      <FormField
        label="Ikon"
        :hint="
          iconPickedByHand
            ? 'Sparas på gruppen i API:t och syns därför på alla dina enheter.'
            : 'Föreslås utifrån namnet – välj själv för att ändra.'
        "
      >
        <GroupIconPicker :model-value="icon" @update:model-value="pickIcon" />
      </FormField>

      <FormField
        label="Lampor"
        hint="Lampan tänds och släcks med gruppen. Med Ställ in sätts även ljusstyrka och färg vid påslag."
      >
        <LightGroupEditor v-model="lightMembers" />
      </FormField>

      <FormField
        label="IR-apparater"
        hint="TV och liknande. Varje apparat får egna knappar för på och för av – de trycks i den ordning de står."
      >
        <IrGroupEditor v-model="irMembers" />
      </FormField>

      <FormField
        v-slot="{ id, describedBy }"
        label="Alexa-namn (engelska)"
        hint="Alexa hör svenska namn dåligt. Lämna tomt om du inte använder Alexa."
      >
        <input
          :id="id"
          v-model="alexaName"
          type="text"
          placeholder="t.ex. office"
          autocapitalize="none"
          spellcheck="false"
          maxlength="100"
          :aria-describedby="describedBy"
        />
      </FormField>

      <FormField
        label="Färg"
        hint="Varje färg har ett eget steg för mörkt och ljust läge, så ikonen syns i båda."
      >
        <GroupColorPicker v-model="color" :preview-icon="previewIcon" />
      </FormField>

      <FormField
        label="Uttag i gruppen"
        :hint="`${selected.length} valda. Listan ersätter gruppens nuvarande uttag.`"
      >
        <div class="gf__picker">
          <input
            v-model="query"
            type="search"
            class="gf__search"
            placeholder="Sök uttag"
            aria-label="Sök uttag"
          />

          <ul class="gf__list">
            <li v-for="p in visible" :key="p.id">
              <label class="gf__row">
                <input
                  type="checkbox"
                  :checked="selected.includes(p.id)"
                  @change="toggle(p.id)"
                />
                <span class="gf__name">{{ p.name }}</span>
                <span v-if="p.on === true" class="gf__on">På</span>
              </label>
            </li>
            <li v-if="!visible.length" class="gf__none">Inga uttag matchar.</li>
          </ul>
        </div>
      </FormField>

      <!-- Fel från API:t, t.ex. upptaget Alexa-namn, visas i formuläret så
           arket inte stängs och man kan rätta direkt. -->
      <p v-if="error || submitError" class="gf__error" role="alert">
        {{ error ?? submitError }}
      </p>
    </div>

    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">Avbryt</AppButton>
      <AppButton variant="primary" :loading="saving" @click="submit">
        {{ group ? 'Spara' : 'Skapa grupp' }}
      </AppButton>
    </template>
  </AppSheet>
</template>

<style scoped lang="scss">
.gf {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.gf__picker {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

/* Checkbox-listan styrs av egna regler, inte FormFields :deep-input-stil. */
.gf__list {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
}

.gf__row {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: 10px 12px;
  cursor: pointer;
  border-bottom: 1px solid var(--border);

  &:hover {
    background: var(--surface-hover);
  }

  input[type='checkbox'] {
    width: 18px;
    min-height: 18px;
    height: 18px;
    flex: none;
    accent-color: var(--accent);
  }
}

.gf__list li:last-child .gf__row {
  border-bottom: 0;
}

.gf__name {
  @include truncate;

  flex: 1;
  font-size: 0.875rem;
}

.gf__on {
  padding: 1px 8px;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-full);
}

.gf__none {
  padding: var(--sp-4);
  text-align: center;
  font-size: 0.8125rem;
  color: var(--text-faint);
}

.gf__error {
  font-size: 0.8125rem;
  color: var(--danger);
}
</style>
