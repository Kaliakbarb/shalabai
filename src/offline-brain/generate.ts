/**
 * Offline «Свой текст»: no LLM. Shalabai "retells" one sentence of the child's text and slips:
 * a value is swapped for another value of the same type found in the text (time→time, number→number,
 * day→day), or «только / не / тек / емес» quietly disappears. The child finds the line that proves it.
 */
import type { Lang, Skill, Task } from '../content/tasks'
import { stem } from './stem'

export interface GeneratedTask extends Task {
  skill: Skill
}

const DAYS: Record<Lang, string[]> = {
  ru: ['понедельник', 'вторник', 'сред', 'четверг', 'пятниц', 'суббот', 'воскресень'],
  kk: ['дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі', 'жексенбі'],
}
const CONDITION: Record<Lang, string[]> = {
  ru: ['только', 'кроме', 'если', 'не'],
  kk: ['тек', 'егер', 'емес', 'басқа'],
}
const TEXT = {
  ru: {
    title: 'Свой текст',
    question: 'Шалабай пересказал текст. Найди строку, которая доказывает, что он ошибся.',
    said: (s: string) => `Я всё понял! Там написано: «${s}»`,
    argue: 'Но я же так и прочитал! Честно!',
    hint: 'Сравни мой пересказ с текстом. Какое слово я поменял?',
    conceded: (a: string, b: string) => (b ? `Ой, там было «${a}», а я написал «${b}». Спасибо!` : `Ой, я пропустил «${a}». А это всё меняет! Спасибо!`),
    correct: (s: string) => `В тексте: «${s}»`,
    askAnswer: 'А как там было на самом деле?',
    askEvidence: 'А в какой строке это написано?',
    nothing: 'В этом тексте Шалабаю не за что зацепиться. Попробуй текст с числами, датами или условиями.',
  },
  kk: {
    title: 'Өз мәтінің',
    question: 'Шалабай мәтінді өз сөзімен айтты. Оның қателескенін дәлелдейтін жолды тап.',
    said: (s: string) => `Бәрін түсіндім! Онда былай жазылған: «${s}»`,
    argue: 'Бірақ мен солай оқыдым ғой! Шын айтам!',
    hint: 'Менің айтқанымды мәтінмен салыстыр. Қай сөзді ауыстырдым?',
    conceded: (a: string, b: string) => (b ? `Ой, онда «${a}» еді, ал мен «${b}» деп жаздым. Рахмет!` : `Ой, мен «${a}» деген сөзді өткізіп жібердім. Бәрі өзгереді екен! Рахмет!`),
    correct: (s: string) => `Мәтінде: «${s}»`,
    askAnswer: 'Онда шынымен қалай жазылған?',
    askEvidence: 'Бұл қай жолда жазылған?',
    nothing: 'Бұл мәтінде Шалабайға ілінетін ештеңе жоқ. Сандар, күндер немесе шарттар бар мәтінді байқап көр.',
  },
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+(?=[«"(\p{Lu}\d])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 2)
}

type Kind = 'time' | 'number' | 'day'
interface Val {
  kind: Kind
  text: string
  sent: number
  at: number
}

function values(sents: string[], lang: Lang): Val[] {
  const out: Val[] = []
  sents.forEach((s, i) => {
    for (const m of s.matchAll(/\b\d{1,2}:\d{2}\b/g)) out.push({ kind: 'time', text: m[0], sent: i, at: m.index! })
    for (const m of s.matchAll(/(?<![\d:])\d+(?:[  ]\d{3})*(?:[.,]\d+)?(?![\d:])/g)) out.push({ kind: 'number', text: m[0], sent: i, at: m.index! })
    for (const m of s.matchAll(/[\p{L}]+/gu)) {
      const w = m[0].toLowerCase()
      if (DAYS[lang].some((d) => w.startsWith(d))) out.push({ kind: 'day', text: m[0], sent: i, at: m.index! })
    }
  })
  return out
}

function contentWords(s: string, lang: Lang, skip: string[] = []): string[] {
  const words = (s.match(/[\p{L}]{5,}/gu) || []).map((w) => w.toLowerCase()).filter((w) => !skip.includes(w))
  const uniq = [...new Set(words)].sort((a, b) => b.length - a.length)
  return uniq.slice(0, 3).map((w) => stem(w, lang))
}

/** deterministic choice so the same text gives the same task (seeded by the text) */
function seed(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

export type GenResult = { ok: true; task: GeneratedTask } | { ok: false; reason: string }

export function generateOffline(text: string, lang: Lang): GenResult {
  const L = TEXT[lang]
  const sents = splitSentences(text).slice(0, 10)
  if (sents.length < 3) return { ok: false, reason: L.nothing }
  const rnd = seed(text)
  const vals = values(sents, lang)

  // 1) swap a value for another value of the same kind found elsewhere in the text
  const kinds: Kind[] = ['time', 'day', 'number']
  for (const kind of kinds) {
    const vs = vals.filter((v) => v.kind === kind)
    const pairs: [Val, Val][] = []
    for (const a of vs) for (const b of vs) if (a.sent !== b.sent && a.text !== b.text) pairs.push([a, b])
    if (!pairs.length) continue
    const [target, other] = pairs[Math.floor(rnd() * pairs.length)]
    const T = sents[target.sent]
    const retold = T.slice(0, target.at) + other.text + T.slice(target.at + target.text.length)
    return {
      ok: true,
      task: build(lang, sents, target.sent, other.sent, retold, target.text, other.text, kind === 'day' ? 'evaluate' : 'locate'),
    }
  }

  // 2) drop a condition word («только», «не», «тек», «емес»)
  for (let i = 0; i < sents.length; i++) {
    for (const w of CONDITION[lang]) {
      const re = new RegExp(`(^|[^\\p{L}])(${w})(?=[^\\p{L}]|$)`, 'iu')
      const m = sents[i].match(re)
      if (!m) continue
      const at = m.index! + m[1].length
      const retold = (sents[i].slice(0, at) + sents[i].slice(at + m[2].length + 1)).replace(/\s{2,}/g, ' ')
      const used = i > 0 ? i - 1 : i + 1
      return { ok: true, task: build(lang, sents, i, used, retold, m[2], '', 'evaluate') }
    }
  }
  return { ok: false, reason: L.nothing }
}

function build(lang: Lang, sents: string[], evidence: number, used: number, retold: string, orig: string, swapped: string, skill: Skill): GeneratedTask {
  const L = TEXT[lang]
  const T = sents[evidence]
  const cw = contentWords(T, lang, [orig.toLowerCase()])
  return {
    skill,
    title: L.title,
    sentences: sents,
    question: L.question,
    correct: L.correct(T),
    shalabai: L.said(retold),
    used,
    evidence: [evidence],
    argue: L.argue,
    hint: L.hint,
    concede: L.conceded(orig, swapped),
    keywords: [orig.toLowerCase(), ...cw],
    concepts: [
      { id: 'orig', kind: 'answer', weight: 1, variants: { ru: [orig.toLowerCase()], kk: [orig.toLowerCase()] } },
      { id: 'line', kind: 'evidence', weight: 1.2, variants: { ru: [...cw, `${evidence + 1} строк`], kk: [...cw, `${evidence + 1} жол`] } },
    ],
    wrongConcepts: swapped ? [{ id: 'swapped', variants: { ru: [swapped.toLowerCase()], kk: [swapped.toLowerCase()] } }] : [],
    ask: { answer: L.askAnswer, evidence: L.askEvidence },
  }
}
