<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useDevicesStore } from '@/stores/devices'
import { useSensorsStore } from '@/stores/sensors'
import { dateTime } from '@/utils/format'
import ThemeToggle from '@/components/layout/ThemeToggle.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const router = useRouter()
const auth = useAuthStore()
const devices = useDevicesStore()
const sensors = useSensorsStore()

async function logOut() {
  await auth.logout()
  await router.replace({ name: 'login' })
}

const status = computed(() => {
  if (devices.authFailed) return { tone: 'bad', text: 'Behörighet nekad' }
  if (devices.error) return { tone: 'bad', text: devices.error }
  if (devices.loaded) return { tone: 'ok', text: 'Ansluten' }
  return { tone: 'neutral', text: 'Ansluter…' }
})
</script>

<template>
  <div class="page stack">
    <header class="head">
      <h1 class="head__title">Inställningar</h1>
    </header>

    <section class="card">
      <h2 class="card__title">Konto</h2>
      <div class="row">
        <div class="row__text">
          <strong>{{ auth.user?.name ?? 'Inloggad' }}</strong>
          <small>
            Sessionen ligger i en cookie som appens JavaScript inte kommer åt.
            Utan inloggning svarar API:t 401.
          </small>
        </div>
        <AppButton :loading="auth.busy" @click="logOut">Logga ut</AppButton>
      </div>
    </section>

    <section class="card">
      <h2 class="card__title">Lampor</h2>
      <div class="row">
        <div class="row__text">
          <strong>Govee-lampor</strong>
          <small>
            Tänd, släck, ljusstyrka och färg. Lamporna läggs till i
            Govee-appen och hämtas automatiskt var tionde minut.
          </small>
        </div>
        <AppButton icon="lamp" @click="router.push({ name: 'lights' })">Öppna</AppButton>
      </div>
    </section>

    <section class="card">
      <h2 class="card__title">TV &amp; IR</h2>
      <div class="row">
        <div class="row__text">
          <strong>Fjärrkontroller</strong>
          <small>
            Styr TV och tv-box via IR-dosan. Apparaterna läggs till i
            Smart Life-appen och hämtas automatiskt.
          </small>
        </div>
        <AppButton icon="remote" @click="router.push({ name: 'ir' })">Öppna</AppButton>
      </div>
    </section>

    <section class="card">
      <h2 class="card__title">Alexa</h2>
      <div class="row">
        <div class="row__text">
          <strong>Röststyrning</strong>
          <small>
            Se vad du kan säga, och vilka grupper som saknar engelskt
            Alexa-namn.
          </small>
        </div>
        <AppButton icon="mic" @click="router.push({ name: 'alexa' })">Visa fraser</AppButton>
      </div>
    </section>

    <section class="card">
      <h2 class="card__title">Utseende</h2>
      <div class="row">
        <div class="row__text">
          <strong>Färgtema</strong>
          <small>System följer din telefons eller datorns inställning.</small>
        </div>
        <ThemeToggle />
      </div>
    </section>

    <section class="card">
      <h2 class="card__title">Enheter</h2>

      <div class="row">
        <div class="row__text">
          <strong>Hämta från Tuya-appen</strong>
          <small>
            Läser in nya och flyttade uttag. Kan ta en stund eftersom varje uttag
            kontaktas.
          </small>
        </div>
        <AppButton
          icon="refresh"
          :loading="devices.isBusy('sync')"
          @click="devices.syncFromTuya()"
        >
          Synka
        </AppButton>
      </div>

      <dl class="facts">
        <div>
          <dt>Uttag</dt>
          <dd class="num">{{ devices.plugs.length }}</dd>
        </div>
        <div>
          <dt>Grupper</dt>
          <dd class="num">{{ devices.groups.length }}</dd>
        </div>
        <div>
          <dt>Sensorer</dt>
          <dd class="num">{{ sensors.items.length }}</dd>
        </div>
        <div>
          <dt>Svarar inte</dt>
          <dd class="num">{{ devices.offlinePlugs.length }}</dd>
        </div>
      </dl>
    </section>

    <section class="card">
      <h2 class="card__title">Anslutning</h2>

      <div class="row">
        <div class="row__text">
          <strong>
            <span class="dot" :class="`dot--${status.tone}`" aria-hidden="true" />
            {{ status.text }}
          </strong>
          <small v-if="devices.lastUpdated">
            Senast uppdaterad {{ dateTime(devices.lastUpdated) }}
          </small>
        </div>
        <AppButton icon="refresh" :loading="devices.loading" @click="devices.load()">
          Uppdatera nu
        </AppButton>
      </div>

      <p class="note">
        <AppIcon name="alert" :size="16" />
        <span>
          Appen anropar <code>/api/v1</code> på sin egen adress. En proxy på
          serversidan lägger på din sessions-token och hanterar API:ts
          självsignerade certifikat. Token når aldrig webbläsarens JavaScript,
          och utan inloggning svarar proxyn <code>401</code>.
        </span>
      </p>
    </section>
  </div>
</template>

<style scoped lang="scss">
.head__title {
  @include down(lg) {
    @include visually-hidden;
  }
}

.card {
  @include card;

  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  padding: var(--sp-4);

  @include up(md) {
    padding: var(--sp-5);
  }
}

.card__title {
  font-size: 0.8125rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  flex-wrap: wrap;
}

.row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 240px;
  min-width: 0;

  strong {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 0.9375rem;
    font-weight: 600;
  }

  small {
    max-width: 52ch;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }
}

.dot {
  inline-size: 8px;
  block-size: 8px;
  border-radius: var(--r-full);
  background: var(--text-faint);
}

.dot--ok {
  background: var(--status-good);
}

.dot--bad {
  background: var(--status-critical);
}

.facts {
  display: grid;
  gap: var(--sp-3);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border);

  @include up(md) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  dt {
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  dd {
    font-size: 1.25rem;
    font-weight: 650;
  }
}

.note {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  color: var(--text-muted);
  background: var(--surface-2);
  border-radius: var(--r-sm);

  svg {
    flex: none;
    color: var(--text-faint);
    margin-block-start: 1px;
  }

  code {
    padding: 1px 5px;
    font-size: 0.75rem;
    color: var(--text);
    background: var(--surface-hover);
    border-radius: var(--r-xs);
  }
}
</style>
