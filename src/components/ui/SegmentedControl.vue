<script setup lang="ts">
/** Tidsintervall-väljare. Presets som rader/knappar – aldrig en kalendergrid. */

interface Option {
  value: string
  label: string
  /** Full text för skärmläsare när etiketten är förkortad ("24 h"). */
  title?: string
}

defineProps<{ options: Option[]; label: string }>()

const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="seg" role="group" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="seg__btn"
      :class="{ 'seg__btn--on': model === o.value }"
      :aria-pressed="model === o.value"
      :title="o.title"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.seg {
  display: inline-flex;
  padding: 3px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-full);
}

.seg__btn {
  @include focus-ring(-2px);

  min-height: 30px;
  padding: 0 13px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--text-muted);
  border-radius: var(--r-full);
  white-space: nowrap;

  @include motion-safe {
    transition:
      background-color 0.14s var(--ease),
      color 0.14s var(--ease);
  }

  /* Hover är en spökton så den aldrig tävlar med markeringen. */
  &:hover:not(.seg__btn--on) {
    color: var(--text);
    background: var(--surface-hover);
  }
}

.seg__btn--on {
  color: var(--text);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
</style>
