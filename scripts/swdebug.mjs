import { chromium } from 'playwright'
const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage()
p.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 200)))
await p.goto(process.argv[2], { waitUntil: 'load' })
for (let i = 0; i < 6; i++) {
  await p.waitForTimeout(2000)
  const info = await p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration()
    const keys = await caches.keys()
    const counts = {}
    for (const k of keys) counts[k] = (await (await caches.open(k)).keys()).length
    return { script: r?.active?.scriptURL, state: r?.active?.state, installing: r?.installing?.state, counts }
  })
  console.log(JSON.stringify(info))
}
await b.close()
