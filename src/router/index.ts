import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

/**
 * Vyerna laddas lazy så förstasidan inte drar in historik- och
 * schemaformulär som de flesta besök aldrig öppnar.
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/logga-in',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    // Enda vyn som inte kräver session.
    meta: { title: 'Logga in', public: true },
  },
  {
    path: '/',
    name: 'dashboard',
    component: () => import('@/views/DashboardView.vue'),
    meta: { title: 'Hem' },
  },
  {
    path: '/uttag',
    name: 'plugs',
    component: () => import('@/views/PlugsView.vue'),
    meta: { title: 'Uttag' },
  },
  {
    path: '/uttag/:id',
    name: 'plug',
    component: () => import('@/views/PlugDetailView.vue'),
    meta: { title: 'Uttag', back: 'plugs' },
  },
  {
    path: '/grupper',
    name: 'groups',
    component: () => import('@/views/GroupsView.vue'),
    meta: { title: 'Grupper' },
  },
  {
    path: '/grupper/:gid',
    name: 'group',
    component: () => import('@/views/GroupDetailView.vue'),
    meta: { title: 'Grupp', back: 'groups' },
  },
  {
    path: '/sensorer',
    name: 'sensors',
    component: () => import('@/views/SensorsView.vue'),
    meta: { title: 'Sensorer' },
  },
  {
    path: '/sensorer/:sid',
    name: 'sensor',
    component: () => import('@/views/SensorDetailView.vue'),
    meta: { title: 'Sensor', back: 'sensors' },
  },
  {
    path: '/lampor',
    name: 'lights',
    component: () => import('@/views/LightsView.vue'),
    meta: { title: 'Lampor' },
  },
  {
    path: '/tv',
    name: 'ir',
    component: () => import('@/views/IrView.vue'),
    meta: { title: 'TV & IR' },
  },
  {
    path: '/alexa',
    name: 'alexa',
    component: () => import('@/views/AlexaView.vue'),
    meta: { title: 'Alexa' },
  },
  {
    path: '/installningar',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: 'Inställningar' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: 'Sidan finns inte' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

/**
 * Släpper bara in den som har en giltig session.
 *
 * Sessionen kontrolleras mot servern första gången, inte mot något i
 * webbläsaren – token ligger i en httpOnly-cookie som appen inte kan läsa,
 * så servern är enda källan till om man är inloggad.
 */
router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (!auth.checked) await auth.check()

  if (to.meta.public) {
    // Redan inloggad? Då är inloggningssidan bara i vägen.
    return auth.isLoggedIn && to.name === 'login' ? { name: 'dashboard' } : true
  }

  if (!auth.isLoggedIn) {
    return { name: 'login', query: to.fullPath === '/' ? {} : { next: to.fullPath } }
  }

  return true
})

router.afterEach((to) => {
  const title = (to.meta.title as string | undefined) ?? ''
  document.title = title ? `${title} · Hemmet` : 'Hemmet'
})
