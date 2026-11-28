// Prod smoke test: first visit online → SW installs → go offline → reload → cover + task t1 must work.
import { chromium } from 'playwright'
const url = process.argv[2]
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
const p = await ctx.newPage()
p.setDefaultTimeout(20000)
const errs = []
p.on('pageerror', (e) => errs.push(e.message)); p.on('requestfailed', (r) => console.log('FAILED', r.url().slice(0, 90), r.failure()?.errorText))
await p.goto(url, { waitUntil: 'load' })
let cached = 0
for (let i = 0; i < 30 && cached < 40; i++) {
  await p.waitForTimeout(1000)
  cached = await p.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n })
}
await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
console.log('sw active | cached entries:', cached)
await ctx.setOffline(true)
await p.reload({ waitUntil: 'domcontentloaded' })
await p.waitForSelector('.cover', { timeout: 15000 }).then(() => console.log('offline: cover rendered')).catch(() => console.log('offline: cover NOT rendered'))
console.log('badge:', await p.textContent('.status-badge').catch(() => '?'))
await p.click('.cover-side .sticker.yellow')
await p.fill('#teacher-name', 'Тест')
await p.click('.slip .sticker.blue')
await p.waitForSelector('.sentences.pickable', { timeout: 25000 }).then(() => console.log('offline: t1 ready for the red pen')).catch(async () => { console.log('offline: t1 NOT ready'); await p.screenshot({ path: 'shots/off-fail.png' }) })
await p.locator('.sentence').nth(2).click()
await p.waitForSelector('#explain')
await p.fill('#explain', 'сегодня суббота, автобус в 8:45')
await p.keyboard.press('Enter')
await p.waitForSelector('.stamp', { timeout: 30000 }).then(() => console.log('offline: judged + red pen finale done')).catch(() => console.log('offline: finale NOT reached'))
console.log('errors:', errs.length ? errs : 'none')
await b.close()
