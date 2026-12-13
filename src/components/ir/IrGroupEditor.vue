<script setup lang="ts">
/**
 * Väljer IR-apparater till en grupp och bygger knappföljderna.
 *
 * "På" och "av" är två olika automationer: varje apparat har egna listor, och
 * ordningen i dem är ordningen knapparna trycks i. Därför går både apparater
 * och knappar att flytta om.
 */
import { computed } from 'vue'
import type { GroupIrMember } from '@/api'
import { useIrStore } from '@/stores/ir'
import { categoryInfo, keyLabel } from '@/utils/irKeys'
import AppIcon from '../ui/AppIcon.vue'
import IrKeyList from './IrKeyList.vue'

const model = defineModel<GroupIrMember[]>({ required: true })

const ir = useIrStore()

/** Apparater som ännu inte är med i gruppen. */
const available = computed(() => {
  const chosen = new Set(model.value.map((m) => m.id))
  return ir.items.filter((d) => !chosen.has(d.id))
})

function addDevice(event: Event) {
  const select = event.target as HTMLSelectElement
  const id = Number(select.value)
  select.value = ''
  if (!Number.isFinite(id)) return

  const device = ir.byId.get(id)
  if (!device) return

  // "power" som standard: det är vad API:t använder om listan utelämnas.
  model.value = [...model.value, { id, name: device.name, on: ['power'], off: ['power'] }]
}

function removeDevice(index: number) {
  model.value = model.value.filter((_, i) => i !== index)
}

function moveDevice(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= model.value.length) return
  const next = [...model.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  model.value = next
}

function setKeys(index: number, field: 'on' | 'off', keys: string[]) {
  model.value = model.value.map((m, i) => (i === index ? { ...m, [field]: keys } : m))
}

function iconFor(id: number) {
  const device = ir.byId.get(id)
  return device ? categoryInfo(device.category).icon : 'remote'
}

/** Sammanfattning så man ser vad gruppen gör utan att öppna listorna. */
function summary(member: GroupIrMember): string {
  const on = member.on.length ? member.on.map(keyLabel).join(' → ') : 'Inget'
  const off = member.off.length ? member.off.map(keyLabel).join(' → ') : 'Inget'
  return `På: ${on} · Av: ${off}`
}
</script>

<template>
  <div class="ge">
    <article v-for="(member, i) in model" :key="member.id" class="ge__device">
      <header class="ge__head">
        <span class="ge__icon" aria-hidden="true">
          <AppIcon :name="iconFor(member.id)" :size="16" />
        </span>

        <span class="ge__names">
          <strong>{{ member.name }}</strong>
          <small>{{ summary(member) }}</small>
        </span>

        <span class="ge__tools">
          <button
            type="button"
            class="ge__tool"
            :disabled="i === 0"
            :aria-label="`Flytta ${member.name} uppåt`"
            @click="moveDevice(i, -1)"
          >
            <AppIcon name="chevron-up" :size="15" />
          </button>
          <button
            type="button"
            class="ge__tool"
            :disabled="i === model.length - 1"
            :aria-label="`Flytta ${member.name} nedåt`"
            @click="moveDevice(i, 1)"
          >
            <AppIcon name="chevron-down" :size="15" />
          </button>
          <button
            type="button"
            class="ge__tool ge__tool--remove"
            :aria-label="`Ta bort ${member.name} ur gruppen`"
            @click="removeDevice(i)"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </span>
      </header>

      <div class="ge__lists">
        <div class="ge__list">
          <span class="ge__list-label">Vid på</span>
          <IrKeyList
            :model-value="member.on"
            label="Vid på"
            @update:model-value="(keys) => setKeys(i, 'on', keys)"
          />
        </div>

        <div class="ge__list">
          <span class="ge__list-label">Vid av</span>
          <IrKeyList
            :model-value="member.off"
            label="Vid av"
            @update:model-value="(keys) => setKeys(i, 'off', keys)"
          />
        </div>
      </div>
    </article>

    <select
      v-if="available.length"
      class="ge__add"
      aria-label="Lägg till IR-apparat i gruppen"
      @change="addDevice"
    >
      <option value="">+ Lägg till IR-apparat</option>
      <option v-for="d in available" :key="d.id" :value="d.id">
        {{ d.name }} ({{ categoryInfo(d.category).label }})
      </option>
    </select>

    <p v-else-if="!ir.items.length" class="ge__none">
      Inga IR-apparater hittades. Lägg till dem i Smart Life-appen först.
    </p>
    <p v-else-if="!available.length" class="ge__none">Alla IR-apparater är med i gruppen.</p>
  </div>
</template>

<style scoped lang="scss">
.ge {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.ge__device {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-3);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}

.ge__head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.ge__icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 30px;
  block-size: 30px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: var(--r-xs);
}

.ge__names {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 0.875rem;
  }

  small {
    @include truncate;

    font-size: 0.6875rem;
    color: var(--text-muted);
  }
}

.ge__tools {
  display: flex;
  gap: 2px;
}

.ge__tool {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  inline-size: 30px;
  block-size: 30px;
  color: var(--text-faint);
  border-radius: var(--r-xs);

  &:hover:not(:disabled) {
    color: var(--text);
    background: var(--surface-hover);
  }

  &:disabled {
    opacity: 0.3;
  }
}

.ge__tool--remove:hover:not(:disabled) {
  color: var(--danger);
  background: var(--danger-soft);
}

.ge__lists {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: 1fr;

  @include up(sm) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.ge__list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ge__list-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-muted);
}

.ge__add {
  width: 100%;
  min-height: 42px;
  padding: 0 11px;
  /* 16px hindrar iOS från att zooma in vid fokus. */
  font-size: 16px;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
  }
}

.ge__none {
  font-size: 0.75rem;
  color: var(--text-faint);
}
</style>
