import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Serves /api/* in dev with the same handlers Vercel runs in prod. */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = req.url?.match(/^\/api\/(judge|generate|tts|health)(\?|$)/)
        if (!m) return next()
        const handlers = await server.ssrLoadModule('/server/handlers.ts')
        const { wrap } = await server.ssrLoadModule('/server/vercel.ts')
        return wrap(handlers[m[1]])(req, res)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
  return {
    plugins: [react(), tailwindcss(), devApi()],
    worker: { format: 'es' },
    server: { port: 5230 },
  }
})
