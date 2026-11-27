import { chromium } from 'playwright'
const b = await chromium.launch()
for (const [w, theme] of [[1440, 'dark'], [375, 'light']]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: theme })
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.goto('http://localhost:5230/')
  await p.evaluate(() => { localStorage.setItem('shalabai.lang', 'kk'); localStorage.setItem('shalabai.muted', '1') })
  await p.reload()
  await p.click('.sticker.yellow')
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `shots/kkcover-${w}-${theme}.png` })
  await p.goto('http://localhost:5230/?screen=own')
  await p.click('.phrase-btn')
  await p.click('.sticker.yellow')
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `shots/own-${w}-${theme}.png` })
  console.log(w, 'own note:', await p.textContent('.note-red').catch(() => null))
}
await b.close()
