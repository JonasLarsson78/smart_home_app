import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Kör samma serverkod i dev som på Vercel.
 *
 * Tidigare användes Vites inbyggda `server.proxy`, men den kan bara
 * vidarebefordra – den kan inte hantera inloggning, cookies eller 401. Genom
 * att montera hanterarna från server/ direkt blir dev och produktion samma
 * kodväg, och en bugg i inloggningen går att hitta lokalt.
 */
function apiPlugin(): Plugin {
  return {
    name: 'smart-home-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0]

        // Importeras lazy så att en ändring i server/ slår igenom utan omstart.
        const { handleLogin, handleLogout, handleMe, handleProxy } = await server.ssrLoadModule(
          '/server/handlers.ts',
        )

        try {
          if (path === '/api/auth/login') return void (await handleLogin(req, res))
          if (path === '/api/auth/logout') return void (await handleLogout(req, res))
          if (path === '/api/auth/me') return void (await handleMe(req, res))
          if (path.startsWith('/api/v1')) return void (await handleProxy(req, res))
        } catch (err) {
          // Ett fel här får inte tysta dev-servern.
          server.config.logger.error(`[api] ${String(err)}`)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify({ error: String(err) }))
          }
          return
        }

        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Laddas utan prefix-filter: dessa variabler ska INTE nå klienten, bara
  // serverkoden. Allt som ska nå klienten måste heta VITE_*.
  const env = loadEnv(mode, process.cwd(), '')

  // Hanterarna läser process.env, precis som på Vercel.
  for (const key of ['SMART_HOME_API_URL', 'SMART_HOME_API_TOKEN', 'SMART_HOME_API_INSECURE_TLS']) {
    if (env[key]) process.env[key] = env[key]
  }

  return {
    plugins: [vue(), apiPlugin()],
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
    },
  }
})
