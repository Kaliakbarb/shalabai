import { complete, extractJson, llmAvailable, NoProviderError } from './llm.js'
import { VOICE } from './voice.js'

export interface HandlerResult {
  status: number
  json?: unknown
  body?: Buffer
  contentType?: string
}

type Lang = 'ru' | 'kk'
const LANG_NAME: Record<Lang, string> = { ru: 'русский', kk: 'казахский (қазақ тілі)' }
const asLang = (v: unknown): Lang => (v === 'kk' ? 'kk' : 'ru')
const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '')

/* ------------------------------------------------------------------ judge */

const judgeSystem = (lang: Lang) =>
  `Ты Шалабай, ученик 8 класса из Казахстана: самоуверенный, смешной, добрый, говоришь как подросток, без сленга и без эмодзи. ` +
  `Ты ошибся. Ребёнок объясняет тебе ошибку. Если объяснение указывает на нужную часть текста и верную причину, сдайся и поблагодари. ` +
  `Если нет, поспорь коротко по-детски и НЕ выдавай правильный ответ. Язык: ${LANG_NAME[lang]}. Максимум 2 предложения. ` +
  `Ответ строго JSON без пояснений: {"convinced": boolean, "reply": string}`

export async function judge(input: Record<string, unknown>): Promise<HandlerResult> {
  if (!llmAvailable()) return { status: 503, json: { error: 'no_llm' } }
  const lang = asLang(input.lang)
  const sentences = Array.isArray(input.sentences) ? input.sentences.map((s) => str(s, 400)).slice(0, 12) : []
  const evidence = Array.isArray(input.evidence) ? input.evidence.filter((n) => typeof n === 'number') : []
  const explanation = str(input.explanation, 600).trim()
  if (!sentences.length || !explanation) return { status: 400, json: { error: 'bad_input' } }
  const user = [
    'Текст задания (номер: предложение):',
    ...sentences.map((s, i) => `${i}: ${s}`),
    '',
    `Вопрос: ${str(input.question)}`,
    `Твой (Шалабая) неправильный ответ: ${str(input.shalabai)}`,
    `Правильный ответ (ребёнку не раскрывай): ${str(input.correct)}`,
    evidence.length ? `Предложение-доказательство: ${evidence.join(', ')}` : '',
    `Попытка ребёнка №${Number(input.attempt) || 1}.`,
    '',
    `Объяснение ребёнка: «${explanation}»`,
  ].join('\n')
  try {
    const raw = await complete({ system: judgeSystem(lang), user, maxTokens: 220, timeoutMs: 9000 })
    const j = extractJson<{ convinced?: unknown; reply?: unknown }>(raw)
    const reply = str(j.reply, 400).trim()
    if (!reply) throw new Error('empty reply')
    return { status: 200, json: { convinced: j.convinced === true, reply, source: 'llm' } }
  } catch (e) {
    if (e instanceof NoProviderError) return { status: 503, json: { error: 'no_llm' } }
    return { status: 502, json: { error: 'llm_failed', detail: String((e as Error).message).slice(0, 200) } }
  }
}

/* --------------------------------------------------------------- generate */

const genSystem = (lang: Lang) =>
  `Ты методист по функциональной грамотности (PISA, чтение) для 7–9 классов Казахстана и одновременно пишешь реплики персонажа Шалабая: ` +
  `самоуверенный, смешной, добрый восьмиклассник, без сленга и эмодзи. Из текста пользователя сделай одно задание. ` +
  `Язык всего задания: ${LANG_NAME[lang]}. Ответ строго JSON без пояснений.`

const genSpec = `Формат JSON:
{
 "title": "короткий заголовок (2-4 слова)",
 "skill": "locate" | "integrate" | "evaluate",
 "sentences": ["4–10 предложений, взятых из текста пользователя почти дословно, по одному на элемент"],
 "question": "вопрос по тексту с жизненной ситуацией; ответ однозначно следует из текста",
 "correct": "правильный ответ, коротко",
 "shalabai": "уверенный НЕПРАВИЛЬНЫЙ ответ Шалабая, 1–2 предложения, правдоподобная ошибка выбранного типа",
 "used": номер предложения, на которое ошибочно посмотрел Шалабай,
 "evidence": [номера предложений, которые доказывают правильный ответ],
 "argue": "короткий спор Шалабая (опирается на строку used), 1 предложение",
 "hint": "подсказка Шалабая-вопрос, которая наводит на нужную строку, не раскрывая ответ",
 "concede": "Шалабай признаёт ошибку и называет правильный ответ, 1–2 предложения",
 "keywords": ["3–5 коротких основ слов или чисел, которые встретятся в хорошем объяснении ребёнка"]
}
Типы ошибок: locate — смотрит не ту строку; integrate — не связывает две части текста; evaluate — не проверяет условие «для кого / когда».
Правила: нумерация sentences с 0; used НЕ входит в evidence; evidence не пустой; все номера в пределах sentences.`

export interface GenTask {
  title: string
  skill: 'locate' | 'integrate' | 'evaluate'
  sentences: string[]
  question: string
  correct: string
  shalabai: string
  used: number
  evidence: number[]
  argue: string
  hint: string
  concede: string
  keywords: string[]
}

export function validateTask(t: Partial<GenTask>): string | null {
  if (!t || typeof t !== 'object') return 'not an object'
  const n = Array.isArray(t.sentences) ? t.sentences.length : 0
  if (n < 4 || n > 10) return `sentences must be 4–10, got ${n}`
  if (!t.sentences!.every((s) => typeof s === 'string' && s.trim().length > 0)) return 'empty sentence'
  for (const k of ['title', 'question', 'correct', 'shalabai', 'argue', 'hint', 'concede'] as const)
    if (typeof t[k] !== 'string' || !(t[k] as string).trim()) return `missing ${k}`
  if (!['locate', 'integrate', 'evaluate'].includes(t.skill as string)) return 'bad skill'
  if (!Number.isInteger(t.used) || t.used! < 0 || t.used! >= n) return 'used out of range'
  if (!Array.isArray(t.evidence) || !t.evidence.length) return 'evidence empty'
  if (!t.evidence.every((i) => Number.isInteger(i) && i >= 0 && i < n)) return 'evidence out of range'
  if (t.evidence.includes(t.used!)) return 'used must not be in evidence'
  if (!Array.isArray(t.keywords) || t.keywords.length < 1) return 'keywords empty'
  return null
}

export async function generate(input: Record<string, unknown>): Promise<HandlerResult> {
  if (!llmAvailable()) return { status: 503, json: { error: 'no_llm' } }
  const lang = asLang(input.lang)
  const text = str(input.text, 2500).trim()
  if (text.length < 60) return { status: 400, json: { error: 'too_short' } }
  let user = `${genSpec}\n\nТекст пользователя:\n"""\n${text}\n"""`
  let lastErr = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await complete({ system: genSystem(lang), user, maxTokens: 1400, timeoutMs: 22000 })
      const t = extractJson<GenTask>(raw)
      t.keywords = (t.keywords || []).map((k) => String(k).toLowerCase().trim()).filter(Boolean).slice(0, 6)
      const err = validateTask(t)
      if (!err) return { status: 200, json: { task: t } }
      lastErr = err
      user += `\n\nПредыдущий ответ не прошёл проверку: ${err}. Исправь и верни только JSON.`
    } catch (e) {
      if (e instanceof NoProviderError) return { status: 503, json: { error: 'no_llm' } }
      lastErr = String((e as Error).message)
    }
  }
  return { status: 502, json: { error: 'invalid_task', detail: lastErr.slice(0, 200) } }
}

/* -------------------------------------------------------------------- tts */

export async function tts(input: Record<string, unknown>): Promise<HandlerResult> {
  const key = process.env.ELEVENLABS_API_KEY
  const lang = asLang(input.lang)
  const v = VOICE[lang]
  const text = str(input.text, 260).trim()
  if (!key || !v) return { status: 503, json: { error: 'no_tts' } }
  if (!text) return { status: 400, json: { error: 'bad_input' } }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voiceId}?output_format=mp3_44100_64`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: v.liveModel, voice_settings: v.settings, language_code: v.languageCode }),
    })
    if (!r.ok) return { status: 502, json: { error: 'tts_failed', code: r.status } }
    return { status: 200, body: Buffer.from(await r.arrayBuffer()), contentType: 'audio/mpeg' }
  } catch {
    return { status: 504, json: { error: 'tts_timeout' } }
  } finally {
    clearTimeout(timer)
  }
}

export function health(): HandlerResult {
  return { status: 200, json: { llm: llmAvailable(), tts: !!process.env.ELEVENLABS_API_KEY } }
}
