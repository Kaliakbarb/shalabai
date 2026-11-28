import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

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
    plugins: [
      react(),
      tailwindcss(),
      devApi(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
        manifest: {
          name: 'Шалабай — ИИ-двоечник',
          short_name: 'Шалабай',
          description: 'Ребёнок учит ИИ-двоечника читать и понимать текст. Работает без интернета.',
          lang: 'ru',
          theme_color: '#1D3BB3',
          background_color: '#D9DBD5',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // app shell, fonts, every voiced line and desk sound: precached on the first visit
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,json}'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            // onnxruntime WASM (27 MB): only when the model is actually used, then cache-first
            { urlPattern: /\/assets\/.*\.(wasm|mjs)$/, handler: 'CacheFirst', options: { cacheName: 'shalabai-wasm', expiration: { maxEntries: 6 } } },
          ],
        },
      }),
    ],
    worker: { format: 'es' },
    server: { port: 5230 },
  }
})
