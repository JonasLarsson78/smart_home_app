<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppButton from '@/components/ui/AppButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FormField from '@/components/ui/FormField.vue'
import ServerDown from '@/components/ServerDown.vue'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')

const canSubmit = computed(() => email.value.trim() !== '' && password.value !== '')

/**
 * Servern är nere – då är formuläret meningslöst.
 *
 * Att visa "databasen svarar inte" som ett fält-fel läser som att man
 * skrivit fel lösenord. Det är ett driftavbrott, inte ett inloggningsfel.
 */
const outage = computed(() => auth.serverDown)

async function retry() {
  await auth.check()
  if (auth.isLoggedIn) await router.replace('/')
}

async function submit() {
  if (!canSubmit.value || auth.busy) return

  if (await auth.login(email.value.trim(), password.value)) {
    password.value = ''
    // Tillbaka dit man var på väg, annars startsidan.
    const next = typeof route.query.next === 'string' ? route.query.next : '/'
    await router.replace(next)
  }
}
</script>

<template>
  <div class="login">
    <!-- Ingen kort-wrapper: panelen ÄR kortet, annars blir det dubbla ramar. -->
    <ServerDown v-if="outage" class="login__outage" :retrying="auth.busy" @retry="retry" />

    <form v-else class="login__card" @submit.prevent="submit">
      <span class="login__mark" aria-hidden="true"><AppIcon name="bolt" :size="22" /></span>

      <div class="login__head">
        <h1 class="login__title">Hemmet</h1>
        <p class="login__sub">Logga in för att styra uttag och grupper.</p>
      </div>

      <FormField v-slot="{ id }" label="E-post">
        <input
          :id="id"
          v-model="email"
          type="email"
          autocomplete="username"
          inputmode="email"
          autocapitalize="none"
          spellcheck="false"
          required
        />
      </FormField>

      <FormField v-slot="{ id }" label="Lösenord">
        <input
          :id="id"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
        />
      </FormField>

      <p v-if="auth.error" class="login__error" role="alert">
        <AppIcon name="alert" :size="16" />
        <span>{{ auth.error }}</span>
      </p>

      <AppButton
        type="submit"
        variant="primary"
        block
        :loading="auth.busy"
        :disabled="!canSubmit"
      >
        Logga in
      </AppButton>

      <p class="login__note">
        Sessionen sparas i en cookie som appens JavaScript inte kommer åt.
      </p>
    </form>
  </div>
</template>

<style scoped lang="scss">
.login {
  display: grid;
  place-items: center;
  min-block-size: 100dvh;
  padding: var(--sp-4);
  /* Egen bakgrund: vyn ligger utanför appskalet. */
  background: var(--bg);
}

.login__card {
  @include card;

  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  inline-size: 100%;
  max-inline-size: 380px;
  padding: var(--sp-5);
  box-shadow: var(--shadow-lg);
}

.login__outage {
  inline-size: 100%;
  max-inline-size: 380px;
  box-shadow: var(--shadow-lg);
}

.login__mark {
  display: grid;
  place-items: center;
  inline-size: 44px;
  block-size: 44px;
  color: var(--on);
  background: var(--on-soft);
  border-radius: var(--r-md);
}

.login__head {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.login__title {
  font-size: 1.5rem;
}

.login__sub {
  font-size: 0.875rem;
  color: var(--text-muted);
}

.login__error {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  font-size: 0.8125rem;
  color: var(--text);
  background: var(--danger-soft);
  border: 1px solid var(--danger);
  border-radius: var(--r-sm);

  svg {
    flex: none;
    color: var(--danger);
    margin-block-start: 1px;
  }
}

.login__note {
  font-size: 0.75rem;
  color: var(--text-faint);
  text-align: center;
}
</style>
