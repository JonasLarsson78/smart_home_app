import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

/**
 * Vyerna laddas lazy så förstasidan inte drar in historik- och
 * schemaformulär som de flesta besök aldrig öppnar.
 */
const routes: RouteRecordRaw[] = [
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

router.afterEach((to) => {
  const title = (to.meta.title as string | undefined) ?? ''
  document.title = title ? `${title} · Hemmet` : 'Hemmet'
})
