import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Laddas utan prefix-filter: dessa variabler ska INTE nå klienten, bara
  // dev-serverns proxy. Allt som ska nå klienten måste heta VITE_*.
  const env = loadEnv(mode, process.cwd(), '')

  const target = env.SMART_HOME_API_URL ?? 'https://engelskagangen.ddns.net:8081/api/v1'
  const token = env.SMART_HOME_API_TOKEN ?? ''
  const insecure = env.SMART_HOME_API_INSECURE_TLS === '1'

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          // `_abstracts` injiceras i varje .scss och varje <style lang="scss">,
          // så komponenter kan använda up(), card(), $content-max m.m. direkt.
          // Det genererar ingen CSS – bara mixins, funktioner och variabler.
          // Injektionen gäller bara filer Vite skickar till Sass, inte filer
          // som Sass själv drar in via @use, så ingen rekursion uppstår.
          loadPaths: [fileURLToPath(new URL('./src/styles', import.meta.url))],
          additionalData: '@use "abstracts" as *;\n',
        },
      },
    },
    server: {
      host: true, // nåbar från mobilen på samma wifi
      proxy: {
        // Klienten anropar alltid /api/v1/... på egen origin. I prod gör
        // api/[...path].ts exakt samma sak, så klientkoden är oförändrad.
        '/api/v1': {
          target,
          changeOrigin: true,
          // Självsignerat cert (CN=localhost) – gäller bara denna host.
          secure: !insecure,
          rewrite: (path) => path.replace(/^\/api\/v1/, ''),
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      },
    },
  }
})
