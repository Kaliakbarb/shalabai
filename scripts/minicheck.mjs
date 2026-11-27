import { chromium } from 'playwright'
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 375, height: 812 } })
p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
await p.goto('http://localhost:5230/?screen=book&task=1'); await p.evaluate(() => localStorage.setItem('shalabai.muted', '1')); await p.reload()
await p.waitForSelector('.sentences.pickable', { timeout: 20000 })
await p.locator('.sentence').nth(0).click(); await p.waitForTimeout(800)
console.log('mini:', await p.evaluate(() => !!document.querySelector('.mini-sh')), 'portraitTop:', await p.evaluate(() => document.querySelector('.sh-portrait').getBoundingClientRect().top))
await p.screenshot({ path: 'shots/mini-375.png' })
await b.close()
