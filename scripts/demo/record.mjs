// Records the demo: drives the real app in Chromium, captures 1920×1080 frames over CDP screencast,
// logs every voiced line (window.__audioLog) and cut markers. Output → scripts/demo/out/
//   node scripts/demo/record.mjs [baseUrl]
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.argv[2] || 'http://localhost:5230/'
const OUT = 'scripts/demo/out'
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'frames'), { recursive: true })

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2, colorScheme: 'light' })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))

/* ------------------------------------------------ overlay kit (cursor, captions, cards) */
await ctx.addInitScript(() => {
  window.__audioLog = window.__audioLog || []
  const ARROW = `<svg width="30" height="30" viewBox="0 0 30 30"><path d="M4 2 L4 24 L10 18 L14 27 L18 25 L14 16 L22 16 Z" fill="#14203F" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`
  const PEN = `<svg width="44" height="44" viewBox="0 0 32 32"><g transform="rotate(40 16 16)"><path d="M14.5 27 L17.5 27 L16 31 Z" fill="#14203F"/><rect x="13.5" y="2" width="5" height="21" rx="1.2" fill="#D92B21" stroke="#14203F" stroke-width="1"/><path d="M13.5 23 L18.5 23 L17.5 27 L14.5 27 Z" fill="#D9DCE3" stroke="#14203F" stroke-width="1"/></g></svg>`
  const css = `
  #demo-cursor{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;will-change:transform}
  #demo-cursor .pen{display:none} #demo-cursor.pen .pen{display:block} #demo-cursor.pen .arrow{display:none}
  #demo-cursor.hidden{display:none}
  .demo-ripple{position:fixed;z-index:2147483645;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #D92B21;border-radius:50%;pointer-events:none;animation:demoRip .45s ease-out forwards}
  @keyframes demoRip{from{transform:scale(.3);opacity:.9}to{transform:scale(1.5);opacity:0}}
  #demo-cap{position:fixed;left:56px;bottom:40px;z-index:2147483640;max-width:980px;background:#FDFDFB;color:#14203F;
    font:800 27px/1.3 Nunito,system-ui,sans-serif;padding:14px 22px 16px;border-radius:3px;transform:rotate(-1deg) translateY(30px);opacity:0;
    box-shadow:0 1px 0 rgba(20,32,63,.18),0 6px 14px -8px rgba(20,32,63,.45);transition:opacity .35s,transform .35s;border-left:0}
  #demo-cap.on{opacity:1;transform:rotate(-1deg) translateY(0)}
  #demo-cap em{font-style:normal;color:#D92B21}
  #demo-card{position:fixed;inset:0;z-index:2147483641;background:#FDFDFB url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22'%3E%3Cpath d='M22 0V22M0 22H22' fill='none' stroke='%23D7E2F4' stroke-width='1'/%3E%3C/svg%3E");
    display:flex;flex-direction:column;justify-content:center;padding:0 0 0 12vw;opacity:0;transition:opacity .45s}
  #demo-card.on{opacity:1}
  #demo-card::before{content:'';position:absolute;top:0;bottom:0;left:calc(12vw - 46px);width:2px;background:#E8908A}
  #demo-card .w{font-family:Caveat,cursive;font-weight:700;line-height:1.08;clip-path:inset(0 100% 0 0);animation:demoW var(--d,1.2s) linear forwards;animation-delay:var(--at,0s);width:max-content;max-width:80vw}
  #demo-card .p{font-family:Nunito,system-ui,sans-serif;opacity:0;animation:demoF .5s ease-out forwards;animation-delay:var(--at,0s)}
  @keyframes demoW{to{clip-path:inset(0 0 0 0)}} @keyframes demoF{to{opacity:1}}
  #demo-card .sh{position:absolute;right:7vw;bottom:9vh;width:300px;transform:rotate(-6deg)}
  `
  const boot = () => {
    if (document.getElementById('demo-cursor')) return
    const st = document.createElement('style')
    st.textContent = css
    document.head.appendChild(st)
    const c = document.createElement('div')
    c.id = 'demo-cursor'
    c.innerHTML = `<span class="arrow">${ARROW}</span><span class="pen">${PEN}</span>`
    document.body.appendChild(c)
    const cap = document.createElement('div')
    cap.id = 'demo-cap'
    document.body.appendChild(cap)
    let x = -100, y = -100
    const place = () => {
      const pen = c.classList.contains('pen')
      c.style.transform = pen ? `translate(${x - 6}px, ${y - 40}px)` : `translate(${x - 4}px, ${y - 2}px)`
    }
    window.addEventListener('mousemove', (e) => {
      x = e.clientX; y = e.clientY
      const el = document.elementFromPoint(x, y)
      c.classList.toggle('pen', !!el?.closest('.sentences.pickable .sentence'))
      place()
    }, true)
    window.addEventListener('mousedown', (e) => {
      const r = document.createElement('div')
      r.className = 'demo-ripple'
      r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'
      document.body.appendChild(r)
      setTimeout(() => r.remove(), 500)
    }, true)
    place()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
  window.__demo = {
    caption(html) {
      const cap = document.getElementById('demo-cap')
      if (!html) return cap.classList.remove('on')
      const swap = () => { cap.innerHTML = html; cap.classList.add('on') }
      if (cap.classList.contains('on')) { cap.classList.remove('on'); setTimeout(swap, 380) } else swap()
    },
    card(html, withShalabai) {
      let d = document.getElementById('demo-card')
      if (!d) { d = document.createElement('div'); d.id = 'demo-card'; document.body.appendChild(d) }
      const sh = withShalabai ? document.querySelector('.cover-peek svg, .sh-portrait svg') : null
      d.innerHTML = html + (sh ? `<div class="sh">${sh.outerHTML}</div>` : '')
      document.getElementById('demo-cursor').classList.add('hidden')
      requestAnimationFrame(() => d.classList.add('on'))
    },
    hideCard() {
      const d = document.getElementById('demo-card')
      if (d) { d.classList.remove('on'); setTimeout(() => d.remove(), 500) }
      document.getElementById('demo-cursor').classList.remove('hidden')
    },
  }
})

/* ------------------------------------------------------------- screencast */
const cdp = await ctx.newCDPSession(page)
const frames = []
let n = 0
cdp.on('Page.screencastFrame', async (f) => {
  const file = `f${String(n++).padStart(6, '0')}.jpg`
  writeFileSync(join(OUT, 'frames', file), Buffer.from(f.data, 'base64'))
  frames.push({ file, ts: f.metadata.timestamp })
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
const startCast = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 })

/* ------------------------------------------------------------------ helpers */
const marks = []
const mark = (name) => marks.push({ name, t: Date.now() })
const audio = []
const flushAudio = async () => audio.push(...(await page.evaluate(() => window.__audioLog.splice(0))))
const sleep = (ms) => page.waitForTimeout(ms)
let mx = 800, my = 600
async function moveTo(x, y, ms = 650) {
  const steps = Math.max(8, Math.round(ms / 16))
  const x0 = mx, y0 = my
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e + Math.sin(t * Math.PI) * 18)
    await sleep(16)
  }
  mx = x; my = y
}
async function moveToEl(sel, ox = 0.5, oy = 0.5, ms) {
  const box = await page.locator(sel).first().boundingBox()
  await moveTo(box.x + box.width * ox, box.y + box.height * oy, ms)
}
async function click(sel, ox, oy, ms) {
  await moveToEl(sel, ox, oy, ms)
  await sleep(120)
  await page.mouse.down(); await sleep(70); await page.mouse.up()
}
async function quiet(timeout = 15000) {
  await sleep(350)
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-talking'), null, { timeout }).catch(() => {})
}
const caption = async (html) => {
  await flushAudio().catch(() => {})
  await page.evaluate((h) => window.__demo.caption(h), html)
}
const save = () => {
  if (!marks.find((m) => m.name === 'end')) marks.push({ name: 'end', t: Math.round((frames.at(-1)?.ts || Date.now() / 1000) * 1000) })
  writeFileSync(join(OUT, 'timeline.json'), JSON.stringify({ frames, audio, marks }, null, 1))
}
process.on('exit', save)
const card = (html, sh) => page.evaluate(([h, s]) => window.__demo.card(h, s), [html, sh])
const hideCard = () => page.evaluate(() => window.__demo.hideCard())
async function type(sel, text, delay = 55) {
  await page.locator(sel).click()
  await page.keyboard.type(text, { delay })
}

/* ===================================================================== film */
await page.goto(BASE)
await page.evaluate(() => {
  localStorage.clear()
  localStorage.setItem('shalabai.lang', 'ru')
  localStorage.setItem('shalabai.theme', 'light')
  localStorage.setItem('shalabai.muted', '0')
})
await page.reload()
await page.waitForSelector('.cover')
await page.evaluate(() => window.__ml?.start()) // start the e5 download now, so the heat map is the real model
await sleep(1500) // Shalabai slides in behind the card
await page.mouse.move(mx, my)

// 0:00 hook
await card(
  `<div class="w" style="font-size:92px;color:#14203F;--at:.3s;--d:1.3s">Мы не сделали ИИ-учителя.</div>
   <div class="w" style="font-size:112px;color:#D92B21;--at:2.1s;--d:1.4s">Мы сделали ИИ-двоечника.</div>`,
  true,
)
await startCast()
mark('start')
await sleep(6200)
// 0:06 PISA
await card(
  `<div style="display:flex;align-items:center;gap:40px">
     <div class="w" style="font-size:250px;color:#D92B21;--at:.2s;--d:.9s">36%</div>
     <div class="p" style="--at:.9s;max-width:640px"><div style="font-weight:900;font-size:46px;line-height:1.12;color:#14203F">казахстанских школьников достигли базового уровня чтения</div>
     <div style="font-family:Caveat,cursive;font-weight:700;font-size:34px;color:#8A8F99;margin-top:10px">PISA-2025</div></div>
   </div>
   <div class="w" style="font-size:54px;color:#1D3BB3;--at:2.6s;--d:1.6s;margin-top:26px">Проваливаются не на «прочитать», а на «понять»:</div>
   <div class="w" style="font-size:54px;color:#1D3BB3;--at:4.3s;--d:1.8s">найти строку · связать две части · проверить условие</div>`,
  false,
)
await sleep(8600)
await hideCard()
await sleep(500)

// 0:15 cover
await caption('Шалабай — ИИ-ученик, который <em>читает хуже тебя</em>. Ребёнок здесь — учитель.')
await sleep(1600)
await click('.cover-side .sticker.yellow')
await quiet()
await sleep(400)
await caption('Как в настоящей тетради: учитель подписывает своё имя')
await type('#teacher-name', 'Айгерім', 110)
await sleep(500)
await click('.slip .sticker.blue')
await caption(null)
await page.waitForSelector('.sentences', { timeout: 15000 })

// 0:35 task 1 — Shalabai answers
await sleep(700)
await caption('Шалабай уверенно отвечает — голосом и синей ручкой. Жёлтый маркер: куда он смотрел')
await page.waitForSelector('.sentences.pickable', { timeout: 30000 })
await quiet()
await caption('Ребёнок берёт <em>красную ручку</em> и ищет строку, которая доказывает ошибку')
mark('cutE')
const t0ml = Date.now()
await page.waitForFunction(() => window.__ml?.ready(), null, { timeout: 180000, polling: 500 })
console.log('e5 ready after extra', Date.now() - t0ml, 'ms')
await sleep(300)
mark('cutE-end')
await moveToEl('.sentence >> nth=4', 0.4, 0.5, 900)
await sleep(500)
await moveToEl('.sentence >> nth=0', 0.35, 0.5, 700)
await sleep(300)
await click('.sentence >> nth=0', 0.35, 0.5, 200)
await sleep(600)
await caption('Промах → «горячо / холодно»: нейросеть e5 <em>прямо в браузере</em> подсказывает, где теплее')
await quiet()
await sleep(2600)
await moveToEl('.sentence >> nth=3', 0.4, 0.5, 700)
await sleep(400)
await click('.sentence >> nth=2', 0.45, 0.5, 600)
await caption('Нашёл! Строка обведена, в тетради «2». Шалабай спорит')
await quiet()
await sleep(400)
await caption('Теперь надо <em>объяснить</em> Шалабаю его ошибку — текстом или голосом')
await moveToEl('#explain', 0.3, 0.4)
await type('#explain', 'Ты неправ', 80)
await sleep(300)
await page.keyboard.press('Enter')
await sleep(400)
await caption('Неубедительно — Шалабай не сдаётся')
await quiet()
await sleep(500)
await page.fill('#explain', '')
await caption('Объяснение проверяет ИИ-судья. Без интернета — офлайн-судья в браузере')
await type('#explain', 'Сегодня суббота! В субботу автобус в 8:45, значит ждать 45 минут.', 45)
await sleep(400)
await page.keyboard.press('Enter')
await caption(null)
await moveTo(1560, 860, 500)
await page.waitForSelector('.stamp', { timeout: 40000 })
await sleep(1600)
await caption('Эффект протеже: <em>объясняя другому</em>, понимаешь сам')
await sleep(3200)

// 1:45 page turn → task 2 in Kazakh
await caption(null)
await click('.done-row .sticker.blue')
await sleep(1200)
mark('cutA')
await quiet(4000)
await caption('Полностью на казахском: текст, голос Шалабая, рукописный шрифт')
await click('.lang-sticker button >> nth=1', 0.5, 0.5, 700)
await sleep(300)
mark('cutA-end')
await page.waitForSelector('.sentences.pickable', { timeout: 30000 })
await quiet()
await caption('Навык 2 из PISA: <em>связать две части текста</em>')
await click('.sentence >> nth=4', 0.4, 0.5, 900)
await quiet()
await type('#explain', 'Бұл көшет! Көшетке екі есе аз, яғни жарты қасық.', 45)
await page.keyboard.press('Enter')
await caption(null)
await moveTo(1560, 860, 500)
await page.waitForSelector('.stamp', { timeout: 40000 })
await sleep(2200)

// task 3 back in Russian, quick
await click('.done-row .sticker.blue')
await sleep(800)
mark('cutB')
await click('.lang-sticker button >> nth=0', 0.5, 0.5, 500)
await sleep(200)
mark('cutB-end')
await page.waitForFunction(() => document.querySelector('.task-title')?.textContent?.includes('акимат'), null, { timeout: 15000 }).catch(() => {})
await caption('Навык 3: <em>проверить условие</em> — «для кого / когда»')
await page.waitForSelector('.sentences.pickable', { timeout: 30000 })
await quiet()
await click('.sentence >> nth=4', 0.4, 0.5, 900)
await quiet()
await type('#explain', 'Машина только на Абая и Байтурсынова, а Сейфуллина берёт воду у колонки возле школы.', 35)
await page.keyboard.press('Enter')
await caption(null)
await moveTo(1560, 860, 500)
await page.waitForSelector('.stamp', { timeout: 40000 })
await sleep(1500)
await click('.done-row .sticker.blue')
await sleep(900)
await caption('Дневник Шалабая: три навыка, «2» → «5». Проверила: Айгерім')
await sleep(1200)
await quiet()
await sleep(1500)

// journal
await caption('Учителю: классный журнал — какой навык проседает у класса')
await click('.tab.t-journal', 0.5, 0.5, 800)
await sleep(5200)
await moveToEl('.conclusion', 0.6, 0.5, 900)
await sleep(2200)

// offline
await caption('Сельская школа, интернет пропал')
await sleep(1600)
await flushAudio()
await ctx.setOffline(true)
await page.evaluate(() => { location.href = '/' })
await page.waitForSelector('.cover', { timeout: 20000 })
await startCast()
await page.mouse.move(mx, my)
await caption('Без сети: тетрадь открывается, Шалабай говорит, судья работает в браузере')
await sleep(900)
await click('.cover-side .sticker.yellow')
await sleep(900)
mark('cutC')
await quiet()
mark('cutC-end')
await click('.slip .sticker.blue')
await page.waitForSelector('.sentences.pickable', { timeout: 30000 })
mark('cutD')
await quiet()
mark('cutD-end')
await click('.sentence >> nth=2', 0.45, 0.5, 700)
await quiet()
await type('#explain', 'Сегодня суббота, автобус в 8:45', 40)
await page.keyboard.press('Enter')
await caption(null)
await moveTo(1560, 860, 500)
await page.waitForSelector('.stamp', { timeout: 40000 })
await sleep(2000)

// end card
await card(
  `<div class="w" style="font-size:104px;color:#14203F;--at:.2s;--d:1.2s">Шалабай читает хуже тебя.</div>
   <div class="w" style="font-size:118px;color:#D92B21;--at:1.6s;--d:1.3s">Пока ты его не научишь.</div>
   <div class="p" style="--at:3.1s;margin-top:34px;font-weight:900;font-size:44px;color:#1D3BB3">shalabai.vercel.app</div>
   <div class="p" style="--at:3.4s;margin-top:8px;font-family:Caveat,cursive;font-weight:700;font-size:34px;color:#8A8F99">Órleu Hack 2026 · «Образование: читать и понимать»</div>`,
  true,
)
await sleep(6500)
mark('end')
await cdp.send('Page.stopScreencast')
await flushAudio()
await sleep(300)
console.log(`frames=${frames.length} audio=${audio.filter((a) => a.src).length} marks=${marks.map((m) => m.name).join(',')}`)
await browser.close()
