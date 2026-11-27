import { chromium } from 'playwright'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 })
await p.goto('http://localhost:5231/?screen=diary')
await p.evaluate(() => { localStorage.setItem('shalabai.muted', '1'); localStorage.setItem('shalabai.lang', 'ru'); localStorage.setItem('shalabai.theme', 'light') })
await p.reload()
await p.waitForTimeout(2600)
await p.evaluate(() => {
  const sh = document.querySelector('.sh-portrait svg').outerHTML
  const d = document.createElement('div')
  d.style.cssText = `position:fixed;inset:0;z-index:99999;background:#FDFDFB url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22'%3E%3Cpath d='M22 0V22M0 22H22' fill='none' stroke='%23D7E2F4' stroke-width='1'/%3E%3C/svg%3E");display:flex;flex-direction:column;justify-content:center;padding-left:12vw`
  d.innerHTML = `<div style="position:absolute;top:0;bottom:0;left:calc(12vw - 46px);width:2px;background:#E8908A"></div>
  <div style="font:700 104px/1.08 Caveat,cursive;color:#14203F">Шалабай читает хуже тебя.</div>
  <div style="font:700 118px/1.08 Caveat,cursive;color:#D92B21">Пока ты его не научишь.</div>
  <div style="margin-top:34px;font:900 44px Nunito,sans-serif;color:#1D3BB3">shalabai.vercel.app</div>
  <div style="margin-top:8px;font:700 34px Caveat,cursive;color:#8A8F99">Órleu Hack 2026 · «Образование: читать и понимать»</div>
  <div style="position:absolute;right:7vw;bottom:9vh;width:300px;transform:rotate(-6deg)">${sh}</div>`
  document.body.appendChild(d)
})
await p.waitForTimeout(500)
await p.screenshot({ path: 'scripts/demo/out/frames/zz_endcard.png' })
await b.close()
console.log('endcard ok')
