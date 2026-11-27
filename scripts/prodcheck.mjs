import { chromium } from 'playwright'
const url = process.argv[2]
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
const p = await ctx.newPage()
const errs = []
p.on('pageerror', (e) => errs.push(e.message))
p.on('console', (m) => m.type() === 'error' && !/negative value/.test(m.text()) && errs.push(m.text().slice(0, 160)))
await p.goto(url, { waitUntil: 'networkidle' })
await p.waitForTimeout(4000)
const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))
const cached = await p.evaluate(async () => { const ks = await caches.keys(); let n = 0; for (const k of ks) n += (await (await caches.open(k)).keys()).length; return n })
console.log('sw registered:', sw, '| cached entries:', cached, '| errors:', errs.length ? errs : 'none')
// offline reload
await ctx.setOffline(true)
await p.reload({ waitUntil: 'load' }).catch((e) => console.log('offline reload failed', e.message))
await p.waitForTimeout(1500)
console.log('offline title:', await p.title(), '| cover rendered:', await p.locator('.cover').count())
await p.click('.sticker.yellow').catch(() => {})
await p.waitForTimeout(800)
await p.fill('#teacher-name', 'Тест').catch(() => {})
await p.click('.slip .sticker.blue').catch(() => {})
await p.waitForSelector('.sentences.pickable', { timeout: 25000 }).then(() => console.log('offline task ready')).catch(() => console.log('offline task NOT ready'))
await b.close()
