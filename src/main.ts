import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { setConnectionHandler, setUnauthorizedHandler } from './api/client'
import { useAuthStore } from './stores/auth'
import { useConnectionStore } from './stores/connection'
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

// Varje anrops utfall matar anslutningsläget, så appen kan visa ett
// ihållande besked i stället för en notis som försvinner.
setConnectionHandler((error) => {
  useConnectionStore().report(error)
})

app.use(router).mount('#app')
