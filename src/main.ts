import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { setUnauthorizedHandler } from './api/client'
import { useAuthStore } from './stores/auth'
import './styles/global.scss'

const app = createApp(App)
app.use(createPinia())

/**
 * Ett 401 från vilket dataanrop som helst betyder att sessionen tagit slut.
 * Då ska hela appen tillbaka till inloggningen, inte bara den vy som råkade
 * göra anropet.
 */
setUnauthorizedHandler(() => {
  const auth = useAuthStore()
  if (!auth.isLoggedIn) return
  auth.sessionExpired()
  void router.replace({ name: 'login' })
})

app.use(router).mount('#app')
