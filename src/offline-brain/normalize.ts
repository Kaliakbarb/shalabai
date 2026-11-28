/**
 * Step 1 of the offline brain: normalisation that keeps track of where every token came from,
 * so the words that convinced Shalabai can be underlined in the child's own text.
 *   lowercase, ё→е, punctuation out (":" survives inside times),
 *   number words → digits, "8.45" / "8 45" / "восемь сорок пять" / "сегіз қырық бес" → "8:45",
 *   "45 мин" / "сорок пять минут" → "45мин", "1 200" → "1200".
 */
export type Lang = 'ru' | 'kk'

export interface Tok {
  t: string
  /** span in the original text */
  s: number
  e: number
}

const RU_NUM: Record<string, number> = {
  ноль: 0, нуль: 0,
  один: 1, одна: 1, одну: 1, одно: 1, одного: 1, одной: 1,
  два: 2, две: 2, двух: 2,
  три: 3, трех: 3,
  четыре: 4, четырех: 4,
  пять: 5, пяти: 5,
  шесть: 6, шести: 6,
  семь: 7, семи: 7,
  восемь: 8, восьми: 8,
  девять: 9, девяти: 9,
  десять: 10, десяти: 10,
  одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15,
  шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19,
  двадцать: 20, двадцати: 20, тридцать: 30, тридцати: 30, сорок: 40, сорока: 40,
  пятьдесят: 50, пятидесяти: 50, шестьдесят: 60, шестидесяти: 60,
  сто: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500, шестьсот: 600,
  семьсот: 700, восемьсот: 800, девятьсот: 900,
  тысяча: 1000, тысячи: 1000, тысяч: 1000, тысячу: 1000,
}
const KK_NUM: Record<string, number> = {
  нөл: 0, бір: 1, екі: 2, үш: 3, төрт: 4, бес: 5, алты: 6, жеті: 7, сегіз: 8, тоғыз: 9,
  он: 10, жиырма: 20, отыз: 30, қырық: 40, елу: 50, алпыс: 60, жүз: 100, мың: 1000,
}
/** Kazakh number words may carry a case suffix: «сегізде», «қырық бесте», «жүзге» */
const KK_NUM_SUFFIX = /^(де|да|те|та|ге|ға|ке|қа|ден|дан|тен|тан|нен|нан|ші|шы|інші|ыншы|еу|ау|ау|дің|дың|тің|тың|нің|ның)$/
const TENS = new Set([20, 30, 40, 50])

function numWord(w: string, lang: Lang): number | null {
  if (lang === 'ru') return w in RU_NUM ? RU_NUM[w] : null
  if (w in KK_NUM) return KK_NUM[w]
  if (w === 'он' || w.startsWith('он')) return null // «онда» is "there", not ten
  for (const k of Object.keys(KK_NUM)) if (w.startsWith(k) && KK_NUM_SUFFIX.test(w.slice(k.length))) return KK_NUM[k]
  return null
}

const WORD = /[\p{L}\p{N}]+(?:[:.,][\p{N}]+)?(?:-[\p{L}]+)?/gu

/** raw word tokens with spans */
export function tokenize(text: string): Tok[] {
  const out: Tok[] = []
  for (const m of text.matchAll(WORD)) out.push({ t: m[0], s: m.index!, e: m.index! + m[0].length })
  return out
}

/** value of a run of number words, or a time when it looks like «восемь сорок пять» */
function compose(vals: number[]): { value?: number; time?: string } {
  // hour (0–23) followed by minutes built from tens (+units): 8 | 40 5 → 8:45
  if (vals.length >= 2 && vals[0] <= 23 && TENS.has(vals[1]) && (vals.length === 2 || (vals.length === 3 && vals[2] < 10))) {
    const min = vals[1] + (vals[2] ?? 0)
    return { time: `${vals[0]}:${String(min).padStart(2, '0')}` }
  }
  let total = 0
  let cur = 0
  for (const v of vals) {
    if (v === 1000) {
      total += (cur || 1) * 1000
      cur = 0
    } else if (v === 100 && cur > 0 && cur < 10) cur *= 100
    else cur += v
  }
  return { value: total + cur }
}

const MINUTE = /^(мин|минут|минуты|минуту|минутка|минуттан|минутта|минутқа)$/

export function normalizeTokens(text: string, lang: Lang): Tok[] {
  const raw = tokenize(text.toLowerCase().replace(/ё/g, 'е'))
  // strip Kazakh hyphenated suffixes from numbers: 8:45-те → 8:45
  for (const r of raw) {
    const m = r.t.match(/^(\d+(?:[:.,]\d+)?)-[\p{L}]+$/u)
    if (m) r.t = m[1]
  }
  const out: Tok[] = []
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i]
    // number words run
    const v0 = numWord(r.t, lang)
    if (v0 !== null) {
      const vals = [v0]
      let j = i + 1
      while (j < raw.length) {
        const v = numWord(raw[j].t, lang)
        if (v === null) break
        vals.push(v)
        j++
      }
      const c = compose(vals)
      out.push({ t: c.time ?? String(c.value), s: r.s, e: raw[j - 1].e })
      i = j - 1
      continue
    }
    out.push({ ...r })
  }
  // digit patterns
  const res: Tok[] = []
  for (let i = 0; i < out.length; i++) {
    const a = out[i]
    let t = a.t
    // 8.45 / 8,45 → 8:45 when it reads as a time
    let m = t.match(/^(\d{1,2})[.,](\d{2})$/)
    if (m && Number(m[1]) <= 23 && Number(m[2]) <= 59) t = `${m[1]}:${m[2]}`
    m = t.match(/^(\d{1,2}):(\d{2})$/)
    if (m) t = `${Number(m[1])}:${m[2]}`
    const b = out[i + 1]
    // 1 200 → 1200 (thousands written with a space)
    if (/^\d{1,3}$/.test(t) && b && /^\d{3}$/.test(b.t)) {
      res.push({ t: t + b.t, s: a.s, e: b.e })
      i++
      continue
    }
    // 8 45 → 8:45
    if (/^\d{1,2}$/.test(t) && Number(t) <= 23 && b && /^\d{2}$/.test(b.t) && Number(b.t) <= 59 && !(out[i + 2] && MINUTE.test(out[i + 2].t))) {
      res.push({ t: `${Number(t)}:${b.t}`, s: a.s, e: b.e })
      i++
      continue
    }
    // 45 минут → 45мин
    if (/^\d+$/.test(t) && b && MINUTE.test(b.t)) {
      res.push({ t: `${t}мин`, s: a.s, e: b.e })
      i++
      continue
    }
    res.push({ t, s: a.s, e: a.e })
  }
  return res
}

export function normalize(text: string, lang: Lang): string {
  return normalizeTokens(text, lang)
    .map((x) => x.t)
    .join(' ')
}
