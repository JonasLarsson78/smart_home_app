<script setup lang="ts">
/**
 * Väljare för en grupps ikon.
 *
 * Värdet är fritext – samma sak API:t lagrar. Rutnätet sätter ett ikonnamn
 * ("sofa"), emoji-fältet sätter tecknet självt ("🛋️").
 */
import { computed } from 'vue'
import { GROUP_ICON_CHOICES, isIconName, resolveIconSpec } from '@/utils/groupIcons'
import AppIcon from './ui/AppIcon.vue'

const model = defineModel<string>({ required: true })

/** Snabbval. Tangentbordet på telefonen har ändå alla andra. */
const EMOJI_SUGGESTIONS = ['🛋️', '🛏️', '💡', '🍳', '☕', '🚿', '🧺', '🪴', '🎄', '🧸', '🖥️', '🎮', '🔌', '🚗']

const spec = computed(() => resolveIconSpec(model.value))

/** Sant när värdet är fritext snarare än ett ikonnamn vi kan rita. */
const isText = computed(() => spec.value?.kind === 'text')

const emojiValue = computed({
  get: () => (isText.value ? model.value : ''),
  set: (next: string) => {
    model.value = next.trim()
  },
})
</script>

<template>
  <div class="gip">
    <div class="gip__grid" role="radiogroup" aria-label="Ikon ur appens uppsättning">
      <button
        v-for="c in GROUP_ICON_CHOICES"
        :key="c.name"
        type="button"
        class="gip__item"
        :class="{ 'gip__item--on': isIconName(model) && spec?.kind === 'icon' && spec.name === c.name }"
        role="radio"
        :aria-checked="spec?.kind === 'icon' && spec.name === c.name"
        :title="c.label"
        @click="model = c.name"
      >
        <AppIcon :name="c.name" :size="20" />
        <span class="sr-only">{{ c.label }}</span>
      </button>
    </div>

    <div class="gip__emoji">
      <label class="gip__label" for="group-emoji">…eller en emoji</label>

      <div class="gip__row">
        <input
          id="group-emoji"
          v-model="emojiValue"
          type="text"
          class="gip__input"
          inputmode="text"
          autocomplete="off"
          maxlength="8"
          placeholder="🛋️"
          aria-describedby="group-emoji-hint"
        />

        <div class="gip__suggestions">
          <button
            v-for="e in EMOJI_SUGGESTIONS"
            :key="e"
            type="button"
            class="gip__chip"
            :class="{ 'gip__chip--on': model === e }"
            :aria-pressed="model === e"
            :aria-label="`Välj ${e}`"
            @click="model = e"
          >
            {{ e }}
          </button>
        </div>
      </div>

      <p id="group-emoji-hint" class="gip__hint">
        Max två tecken visas. Lämna tomt för att låta namnet bestämma ikonen.
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.gip {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.gip__grid {
  display: grid;
  /* Fyller bredden med så många 44px-rutor som ryms – inget horisontellt
     scrollande, och träffytan följer WCAG 2.5.5 även på telefon. */
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: var(--sp-2);
  max-height: 184px;
  overflow-y: auto;
  padding: var(--sp-2);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
}

.gip__item {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  aspect-ratio: 1;
  min-height: 44px;
  color: var(--text-muted);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  @include motion-safe {
    transition:
      color 0.14s var(--ease),
      background-color 0.14s var(--ease),
      border-color 0.14s var(--ease);
  }

  &:hover {
    color: var(--text);
    border-color: var(--border-strong);
  }
}

.gip__item--on {
  color: var(--on);
  background: var(--on-soft);
  border-color: var(--on);
}

.gip__emoji {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.gip__label {
  font-size: 0.75rem;
  font-weight: 550;
  color: var(--text-muted);
}

.gip__row {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-wrap: wrap;
}

.gip__input {
  /* Smalt fält – det rymmer ändå bara ett par tecken. 16px hindrar iOS
     från att zooma in vid fokus. */
  inline-size: 68px;
  min-height: 44px;
  padding: 0 10px;
  font-size: 20px;
  text-align: center;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
    border-color: var(--accent);
  }
}

.gip__suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.gip__chip {
  @include focus-ring(-2px);

  display: grid;
  place-items: center;
  inline-size: 36px;
  block-size: 36px;
  font-size: 17px;
  background: var(--surface-2);
  border: 1px solid transparent;
  border-radius: var(--r-sm);

  &:hover {
    background: var(--surface-hover);
  }
}

.gip__chip--on {
  border-color: var(--on);
  background: var(--on-soft);
}

.gip__hint {
  font-size: 0.75rem;
  color: var(--text-faint);
}
</style>
