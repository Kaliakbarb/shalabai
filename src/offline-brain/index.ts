/**
 * Shalabai's offline brain. No API, deterministic, unit-tested.
 *   normalise → stem → concepts & negation → intent → (e5 second voice) → verdict → reply
 */
import type { Lang, Task } from '../content/tasks'
import { matchConcepts, type Concept, type WrongConcept } from './concepts'
import { normalize } from './normalize'
import { BANK, clipFor, pick, quoteList, type ReplyKey } from './replies'

export type Intent = 'just_wrong' | 'answer_only' | 'idk' | 'off_topic' | 'rude' | 'reason' | 'agrees'
export type Missing = 'answer' | 'evidence'

export interface BrainVerdict {
  verdict: 'convinced' | 'almost' | 'not'
  intent: Intent
  score: number
  /** surface words from the child's text that matched (for the red underline) */
  matched: string[]
  missing?: Missing
  reply: string
  clip?: string
  /** e5 similarity rescaled to 0..1, when the model was loaded */
  sim?: number
}

/** thresholds, calibrated on tests/fixtures (see DECISIONS.md) */
export const T = { convinced: 2.0, almost: 1.0 }
/** raw e5 cosine lives in ~0.78–0.93; rescale before mixing it into the score */
export const SIM_LO = 0.8
export const SIM_HI = 0.92

const RUDE = /(дурак|дура(?!\p{L})|туп(ой|ая|ица)|идиот|дебил|балбес|придур|заткнись|лох(?!\p{L})|глуп(ый|ая)|ақымақ|топас|есек|мисыз|жынды)/u
const IDK: Record<Lang, RegExp> = {
  ru: /(не знаю|незнаю|без понятия|хз(?!\p{L})|не понял|не понимаю|понятия не имею)/u,
  kk: /(білмеймін|білмедім|білмим|түсінбедім|түсінбеймін|білмейм)/,
}
const JUST_WRONG: Record<Lang, RegExp> = {
  ru: /(неправ|не прав|неправильн|не правильн|ошиб|неверн|не так|ерунд|чушь)/,
  kk: /(қате|дұрыс емес|қателес|дұрыс жауап емес|олай емес)/,
}

export interface BrainOpts {
  /** cosine similarity from e5 (browser worker), if the model is loaded */
  similarity?: (a: string, b: string) => Promise<number | null>
  rnd?: () => number
}

export interface TaskBrain {
  concepts: Concept[]
  wrongConcepts?: WrongConcept[]
  ask?: { answer: string; evidence: string }
  refs?: string[]
}

/** tasks without hand-written concepts (generated ones) fall back to their keywords */
export function brainOf(task: Task): TaskBrain {
  if (task.concepts?.length) return { concepts: task.concepts, wrongConcepts: task.wrongConcepts, ask: task.ask, refs: task.refs }
  return {
    concepts: [{ id: 'kw', kind: 'evidence', weight: 2, variants: { ru: task.keywords, kk: task.keywords } }],
    ask: task.ask,
  }
}

export async function brainJudge(lang: Lang, task: Task, text: string, attempt: number, opts: BrainOpts = {}): Promise<BrainVerdict> {
  void attempt
  const b = brainOf(task)
  const norm = normalize(text, lang)
  const { hits } = matchConcepts(text, text, lang, b.concepts, b.wrongConcepts ?? [])
  const pos = hits.filter((h) => h.kind !== 'wrong' && !h.negated).sort((a, b) => a.at - b.at)
  const wrong = hits.filter((h) => h.kind === 'wrong' && !h.negated)
  const kinds = new Set(pos.map((h) => h.kind))
  const support = kinds.has('evidence') || kinds.has('reason')
  let score = pos.reduce((s, h) => s + h.weight, 0)

  let sim: number | undefined
  if (opts.similarity) {
    const refs = b.refs?.length ? b.refs : [`${task.correct} ${task.concede}`]
    let best: number | null = null
    for (const r of refs) {
      const c = await opts.similarity(text, r)
      if (c != null && (best == null || c > best)) best = c
    }
    if (best != null) {
      sim = Math.max(0, Math.min(1, (best - SIM_LO) / (SIM_HI - SIM_LO)))
      score += 0.5 * sim
    }
  }

  let intent: Intent
  if (pos.length === 0) {
    if (RUDE.test(norm)) intent = 'rude'
    else if (IDK[lang].test(norm)) intent = 'idk'
    else if (wrong.length) intent = 'agrees'
    else if (JUST_WRONG[lang].test(norm)) intent = 'just_wrong'
    else if (sim != null && sim >= 0.75) intent = 'reason'
    else intent = 'off_topic'
  } else if (support) intent = 'reason'
  else intent = 'answer_only'

  let verdict: BrainVerdict['verdict']
  if (score >= T.convinced && support) verdict = 'convinced'
  else if (score >= T.almost || (intent === 'answer_only' && pos.length > 0)) verdict = 'almost'
  else verdict = 'not'
  if (intent === 'rude' && verdict !== 'convinced') verdict = 'not'

  const matched = pos.map((h) => h.surface)
  let missing: Missing | undefined
  if (verdict === 'almost') missing = !kinds.has('answer') && support ? 'answer' : 'evidence'

  // the reply
  let key: ReplyKey
  if (verdict === 'convinced') key = 'convinced'
  else if (intent === 'answer_only') key = 'answer_only'
  else if (verdict === 'almost') key = 'almost'
  else if (intent === 'reason') key = 'not'
  else key = intent as ReplyKey
  const p = pick(key, lang, opts.rnd)
  let reply = p.text
  let clip = clipFor(key, p.idx)
  if (key === 'convinced') {
    reply = reply.replace('{w}', quoteList(matched, lang))
    clip = undefined
  } else if (key === 'almost' || key === 'answer_only') {
    const ask = missing === 'answer' ? b.ask?.answer : b.ask?.evidence
    if (ask) {
      reply = key === 'almost' ? `${reply} ${ask}` : `${BANK.almost[lang][p.idx % BANK.almost[lang].length]} ${ask}`
      clip = undefined
    }
  }
  return { verdict, intent, score: Math.round(score * 100) / 100, matched, missing, reply, clip, sim }
}
