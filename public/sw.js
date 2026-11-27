/* Shalabai offline: app shell + every voiced line cached on install; assets cache-first at runtime. */
const VERSION = 'shalabai-v4'
self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(VERSION)
      await c.addAll(['/', '/audio/manifest.json', '/favicon.svg'])
      // app shell: every /assets/* the HTML references, plus the woff2 fonts the CSS references
      try {
        const html = await (await fetch('/', { cache: 'no-store' })).text()
        const assets = [...new Set([...html.matchAll(/\/assets\/[^"'\s)]+/g)].map((m) => m[0]))]
        await c.addAll(assets)
        for (const css of assets.filter((a) => a.endsWith('.css'))) {
          const txt = await (await fetch(css)).text()
          const fonts = [...new Set([...txt.matchAll(/\/assets\/[^"'\s)]+\.woff2/g)].map((m) => m[0]))]
          await c.addAll(fonts)
        }
      } catch (_) {}
      try {
        const m = await (await fetch('/audio/manifest.json')).json()
        const urls = Object.entries(m).flatMap(([lang, ids]) => ids.map((id) => `/audio/${lang}/${id}.mp3`))
        await c.addAll(urls)
      } catch (_) {}
      self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copy = r.clone()
          caches.open(VERSION).then((c) => c.put('/', copy))
          return r
        })
        .catch(() => caches.match('/', { ignoreVary: true })),
    )
    return
  }
  e.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((r) => {
          if (r.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/audio/'))) {
            const copy = r.clone()
            caches.open(VERSION).then((c) => c.put(req, copy))
          }
          return r
        }),
    ),
  )
})
