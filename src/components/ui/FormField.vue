<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ label: string; hint?: string; error?: string | null }>()

// Kopplar label, hjälptext och fel till fältet utan att anroparen behöver id:n.
const id = useId()
const hintId = `${id}-hint`
</script>

<template>
  <div class="field">
    <label class="field__label" :for="id">{{ label }}</label>
    <slot :id="id" :described-by="hint || error ? hintId : undefined" />
    <p v-if="error" :id="hintId" class="field__error" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="hintId" class="field__hint">{{ hint }}</p>
  </div>
</template>

<style scoped lang="scss">
.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field__label {
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text-muted);
}

.field__hint {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.field__error {
  font-size: 0.75rem;
  color: var(--danger);
}

/* Fälten kommer via slot, så de stylas via :deep. 16px hindrar iOS
   från att zooma in när fältet får fokus. */
.field :deep(input),
.field :deep(select),
.field :deep(textarea) {
  width: 100%;
  min-height: 42px;
  padding: 0 12px;
  font-size: 16px;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
    border-color: var(--accent);
  }

  &::placeholder {
    color: var(--text-faint);
  }
}

.field :deep(textarea) {
  min-height: 80px;
  padding: 10px 12px;
  resize: vertical;
}
</style>
