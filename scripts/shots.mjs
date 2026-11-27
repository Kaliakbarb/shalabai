// Screenshot pass: node scripts/shots.mjs [label] [url-query] — writes shots/<label>-<w>-<theme>.png
import { chromium } from 'playwright'
const label = process.argv[2] || 'cover'
const query = process.argv[3] || ''
const actions = process.argv[4] || ''
const widths = (process.env.W || '375,768,1440').split(',').map(Number)
const themes = (process.env.T || 'light,dark').split(',')
const browser = await chromium.launch()
for (const theme of themes) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : w < 1000 ? 1024 : 900 }, colorScheme: theme, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
    page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 200)))
    await page.goto(`http://localhost:5230/${query}`, { waitUntil: 'networkidle' })
    await page.evaluate((t) => localStorage.setItem('shalabai.theme', t), theme)
    await page.reload({ waitUntil: 'networkidle' })
    if (actions) await new Function('page', `return (async () => { ${actions} })()`)(page)
    await page.waitForTimeout(Number(process.env.WAIT || 1200))
    const sw = await page.evaluate(() => document.documentElement.scrollWidth)
    if (sw > w) console.log(`H-SCROLL at ${w}: scrollWidth=${sw}`)
    await page.screenshot({ path: `shots/${label}-${w}-${theme}.png`, fullPage: process.env.FULL === '1' })
    await ctx.close()
  }
}
await browser.close()
console.log('done')
