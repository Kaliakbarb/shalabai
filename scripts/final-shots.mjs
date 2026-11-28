// The 8 defence screenshots (1920×1080, light unless stated) → screenshots/
import { chromium } from 'playwright'
const BASE = process.env.URL || 'http://localhost:5230/'
const W = Number(process.env.SW || 1920), H = Number(process.env.SH || 1080)
const dir = process.env.DIR || 'screenshots'
const b = await chromium.launch()
async function page(theme = 'light', extra = {}) {
  const ctx = await b.newContext({ viewport: { width: W, height: H } })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.goto(BASE)
  await p.evaluate(([t, x]) => {
    localStorage.clear()
    localStorage.setItem('shalabai.theme', t)
    localStorage.setItem('shalabai.muted', '1')
    localStorage.setItem('shalabai.name', 'Айгерім')
    for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v)
  }, [theme, extra])
  return p
}
const shot = (p, name) => p.screenshot({ path: `${dir}/${name}.png` })

// 1 cover
let p = await page()
await p.reload()
await p.click('.checker input')
await p.waitForTimeout(1800)
await shot(p, '1-cover')
// 2 spread (find phase)
await p.goto(BASE + '?screen=book')
await p.waitForSelector('.sentences.pickable', { timeout: 30000 })
await p.waitForTimeout(700)
await shot(p, '2-spread')
// 3 argue
await p.locator('.sentence').nth(0).click()
await p.waitForTimeout(2600)
await p.locator('.sentence').nth(2).click()
await p.waitForSelector('#explain')
await p.waitForTimeout(1400)
await shot(p, '3-argue')
// 4 hint sticker after two weak explanations
for (const s of ['Ты неправ', 'Неправильно']) {
  await p.fill('#explain', s)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1800)
}
await p.waitForTimeout(800)
await shot(p, '4-hint-sticker')
// 5 finale
await p.fill('#explain', 'Сегодня суббота! В субботу автобус в 8:45, ждать 45 минут')
await p.keyboard.press('Enter')
await p.waitForSelector('.stamp', { timeout: 30000 })
await p.waitForTimeout(1600)
await shot(p, '5-finale-5-stamp')
// 6 journal
await p.click('.desk-item:has-text("Журнал")')
await p.waitForTimeout(1600)
await shot(p, '6-journal')
// 7 aul mode: almost verdict judged by the offline brain
p = await page('light', { 'shalabai.aul': '1' })
await p.goto(BASE + '?screen=book')
await p.waitForSelector('.sentences.pickable', { timeout: 30000 })
await p.locator('.sentence').nth(2).click()
await p.waitForSelector('#explain')
await p.waitForTimeout(1200)
await p.fill('#explain', '45 минут')
await p.keyboard.press('Enter')
await p.waitForTimeout(1600)
await shot(p, '7-aul-mode')
// 8 night
p = await page('dark')
await p.goto(BASE + '?screen=book')
await p.waitForSelector('.sentences.pickable', { timeout: 30000 })
await p.locator('.sentence').nth(1).click()
await p.waitForTimeout(1500)
await shot(p, '8-night')
await b.close()
console.log('final shots done')
