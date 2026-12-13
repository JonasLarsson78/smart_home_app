<script setup lang="ts">
/**
 * Vad man kan säga till Alexa.
 *
 * Fraserna byggs av gruppernas `alexa_name` när det finns, annars av det
 * svenska namnet – som Alexa ofta hör fel. Saknas Alexa-namn visas en
 * uppmaning att lägga till ett.
 */
import { computed, ref } from 'vue'
import { useDevicesStore } from '@/stores/devices'
import { useToastStore } from '@/stores/toasts'
import GroupIcon from '@/components/GroupIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { groupColorStyle } from '@/utils/groupColors'

/**
 * Skillens namn, skrivet som man säger det.
 *
 * I Alexa-konsolen står Invocation Name som `smart a. p. i` – punkterna är
 * Alexas sätt att stava ut bokstäver. Här visas den lästa formen i stället,
 * eftersom fraserna är till för att läsas högt.
 *
 * Byter du namn i konsolen är det bara den här raden som behöver ändras.
 */
const SKILL = 'smart api'

const devices = useDevicesStore()
const toasts = useToastStore()

interface Phrase {
  text: string
  /** Vad frasen gör, för skärmläsare och som liten etikett. */
  what: string
}

interface GroupPhrases {
  id: number
  name: string
  spoken: string
  hasAlexaName: boolean
  group: { name: string; icon: string | null; color: string | null }
  phrases: Phrase[]
}

const groups = computed<GroupPhrases[]>(() =>
  devices.groups.map((g) => {
    const spoken = g.alexaName ?? g.name
    return {
      id: g.id,
      name: g.name,
      spoken,
      hasAlexaName: g.alexaName !== null,
      group: g,
      phrases: [
        { text: `Alexa, ask ${SKILL} to turn on the ${spoken}`, what: 'Slår på' },
        { text: `Alexa, ask ${SKILL} to turn off the ${spoken}`, what: 'Stänger av' },
      ],
    }
  }),
)

const missing = computed(() => groups.value.filter((g) => !g.hasAlexaName).length)

const serverPhrase = `Alexa, ask ${SKILL} is the server running`

/** Senast kopierade frasen, för kvittensen på knappen. */
const copied = ref<string | null>(null)

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = text
    window.setTimeout(() => {
      if (copied.value === text) copied.value = null
    }, 1800)
  } catch {
    // Utklippet kräver säker kontext och tillåtelse; frasen går ändå att läsa.
    toasts.error('Kunde inte kopiera. Markera texten i stället.')
  }
}
</script>

<template>
  <div class="page stack">
    <header class="head">
      <div>
        <h1 class="head__title">Alexa</h1>
        <p class="head__sub">
          Säg fraserna rakt av. Gruppernas Alexa-namn är engelska eftersom
          svenska namn hörs dåligt.
        </p>
      </div>
    </header>

    <p v-if="missing" class="hint" role="status">
      <AppIcon name="alert" :size="17" />
      <span>
        {{ missing }} {{ missing === 1 ? 'grupp saknar' : 'grupper saknar' }}
        Alexa-namn. Lägg till ett engelskt Alexa-namn – Alexa hör svenska namn
        dåligt.
      </span>
    </p>

    <section class="block">
      <h2 class="block__title">Kontrollera servern</h2>
      <div class="card">
        <button type="button" class="phrase" @click="copy(serverPhrase)">
          <span class="phrase__text">”{{ serverPhrase }}”</span>
          <span class="phrase__copy">
            <AppIcon :name="copied === serverPhrase ? 'check' : 'copy'" :size="15" />
            {{ copied === serverPhrase ? 'Kopierad' : 'Kopiera' }}
          </span>
        </button>
      </div>
    </section>

    <section v-if="groups.length" class="block">
      <h2 class="block__title">Grupper</h2>

      <article v-for="g in groups" :key="g.id" class="card group">
        <header class="group__head">
          <span class="group__icon" :style="groupColorStyle(g.group)" aria-hidden="true">
            <GroupIcon :group="g.group" :size="18" />
          </span>

          <span class="group__names">
            <strong>{{ g.name }}</strong>
            <small v-if="g.hasAlexaName">säg ”{{ g.spoken }}”</small>
            <small v-else class="group__warn">
              Inget Alexa-namn – lägg till ett engelskt, Alexa hör svenska dåligt.
            </small>
          </span>

          <RouterLink class="group__edit" :to="{ name: 'group', params: { gid: g.id } }">
            Ändra
          </RouterLink>
        </header>

        <div class="group__phrases">
          <button
            v-for="p in g.phrases"
            :key="p.text"
            type="button"
            class="phrase"
            :aria-label="`Kopiera frasen som ${p.what.toLowerCase()} ${g.name}`"
            @click="copy(p.text)"
          >
            <span class="phrase__what">{{ p.what }}</span>
            <span class="phrase__text">”{{ p.text }}”</span>
            <span class="phrase__copy">
              <AppIcon :name="copied === p.text ? 'check' : 'copy'" :size="15" />
              {{ copied === p.text ? 'Kopierad' : 'Kopiera' }}
            </span>
          </button>
        </div>
      </article>
    </section>

    <EmptyState
      v-else-if="!devices.loading"
      icon="layers"
      title="Inga grupper än"
      hint="Alexa styr grupper. Skapa en grupp först, så dyker fraserna upp här."
    />
  </div>
</template>

<style scoped lang="scss">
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

.hint {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  background: var(--warn-soft);
  border: 1px solid color-mix(in oklab, var(--status-warning) 45%, transparent);
  border-radius: var(--r-md);

  svg {
    flex: none;
    color: var(--status-warning);
    margin-block-start: 1px;
  }
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.block__title {
  font-size: 0.8125rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
}

.card {
  @include card;

  padding: var(--sp-3);
}

.group {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  padding: var(--sp-4);
}

.group__head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.group__icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 36px;
  block-size: 36px;
  color: var(--group-color-safe, var(--text-faint));
  background: var(--surface-2);
  border-radius: var(--r-sm);
}

.group__names {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;

  strong {
    @include truncate;

    font-size: 0.9375rem;
  }

  small {
    font-size: 0.75rem;
    color: var(--text-muted);
  }
}

.group__warn {
  color: var(--status-warning) !important;
}

.group__edit {
  @include focus-ring;

  flex: none;
  font-size: 0.8125rem;
  font-weight: 550;
  border-radius: var(--r-xs);

  &:hover {
    text-decoration: none;
    color: var(--accent-hover);
  }
}

.group__phrases {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.phrase {
  @include focus-ring(-2px);

  display: flex;
  align-items: center;
  gap: var(--sp-3);
  flex-wrap: wrap;
  width: 100%;
  /* 44px träffyta även på telefon. */
  min-height: 44px;
  padding: var(--sp-3);
  text-align: left;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);

  @include motion-safe {
    transition: border-color 0.14s var(--ease);
  }

  &:hover {
    border-color: var(--border-strong);
  }
}

.phrase__what {
  flex: none;
  padding: 2px 8px;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--surface);
  border-radius: var(--r-full);
}

.phrase__text {
  flex: 1;
  min-width: 0;
  font-size: 0.875rem;
  /* Fraserna är engelska; bryt hellre än att klippa. */
  overflow-wrap: anywhere;
}

.phrase__copy {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  font-size: 0.75rem;
  color: var(--text-faint);
}
</style>
