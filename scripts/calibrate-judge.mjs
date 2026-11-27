// Loads the app, waits for multilingual-e5-small in the worker, and measures explanation↔(correct+concede)
// similarity on 5 convincing + 5 unconvincing explanations per language. Prints a threshold.
import { chromium } from 'playwright'
const url = process.env.URL || 'http://localhost:5230/'
const REF = {
  ru: [
    ['45 минут, автобус в 8:45. А-а, я смотрел будни, а сегодня суббота! Значит, 8:45, ждать 45 минут. Спасибо!', [
      ['Ты смотрел будни, а сегодня выходной день, там автобус раньше', 1],
      ['Сегодня не рабочий день, для такого дня отдельное расписание', 1],
      ['В третьей строке для выходных другое время, и ждать меньше часа', 1],
      ['Ты перепутал строки, нужна строка про выходные дни', 1],
      ['Автобус в выходной день уходит раньше, чем ты сказал', 1],
      ['Потому что ты неправ', 0],
      ['Билет для школьников стоит 1200 тенге', 0],
      ['Касса открывается за полчаса', 0],
      ['не знаю', 0],
      ['В пути автобус два с половиной часа', 0],
    ]],
  ],
  kk: [
    ['45 минут, автобус 8:45-те. Ааа, мен жұмыс күндерін қараппын, ал бүгін сенбі! Демек 8:45, 45 минут күтеді. Рахмет!', [
      ['Сен жұмыс күндерін қарадың, ал бүгін демалыс күні', 1],
      ['Демалыс күндері автобус басқа уақытта жүреді, ертерек', 1],
      ['Үшінші жолда демалысқа бөлек кесте бар', 1],
      ['Сен жолдарды шатастырдың, демалыс күнгі жол керек', 1],
      ['Бүгін жұмыс күні емес, сондықтан басқа уақыт', 1],
      ['Сен қателестің', 0],
      ['Билет 1200 теңге тұрады', 0],
      ['Касса жарты сағат бұрын ашылады', 0],
      ['білмеймін', 0],
      ['Жолда екі жарым сағат', 0],
    ]],
  ],
}
const browser = await chromium.launch()
const page = await browser.newPage()
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 200)))
await page.goto(url)
await page.evaluate(() => window.__ml.start())
const t0 = Date.now()
await page.waitForFunction(() => window.__ml.ready(), null, { timeout: 240000, polling: 1000 })
console.log(`model ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
const heat = await page.evaluate(() =>
  window.__ml.heatMap('Сегодня суббота. Асель пришла на остановку в 8:00. Сколько ей ждать автобус?', '45 минут, автобус в 8:45.', [
    'Автобус Туркестан – Шымкент.', 'Будни (пн–пт): отправление в 7:30, 12:00 и 17:30.', 'Суббота и воскресенье: отправление в 8:45 и 15:00.',
    'В пути около 2 часов 30 минут.', 'Билет для школьников стоит 1 200 ₸, для взрослых 2 000 ₸.', 'Касса открывается за 30 минут до первого рейса.',
  ]),
)
console.log('heat t1 ru:', heat.map((h) => h.toFixed(2)).join(' '))
for (const lang of ['ru', 'kk']) {
  for (const [ref, cases] of REF[lang]) {
    const rows = []
    for (const [ex, y] of cases) rows.push([await page.evaluate(([a, b]) => window.__ml.explanationSim(a, b), [ex, ref]), y, ex])
    rows.sort((a, b) => b[0] - a[0])
    for (const [s, y, ex] of rows) console.log(lang, s.toFixed(4), y ? 'POS' : 'neg', ex)
    const pos = rows.filter((r) => r[1]).map((r) => r[0])
    const neg = rows.filter((r) => !r[1]).map((r) => r[0])
    // best threshold by accuracy, ties → the midpoint that favours not being fooled
    let best = [0, 0]
    for (const th of rows.map((r) => r[0])) {
      const acc = pos.filter((s) => s >= th).length + neg.filter((s) => s < th).length
      if (acc > best[1] || (acc === best[1] && th > best[0])) best = [th, acc]
    }
    console.log(`${lang}: minPos=${Math.min(...pos).toFixed(4)} maxNeg=${Math.max(...neg).toFixed(4)} best th=${best[0].toFixed(4)} acc=${best[1]}/10`)
  }
}
await browser.close()
