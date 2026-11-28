import type { Lang, Task } from '../content/tasks'
import { aulOn } from './aul'
import { getHealth, postJson } from './net'
import { brainJudge, type BrainVerdict } from '../offline-brain'
import { explanationSim, modelReady } from './ml'

export type VerdictKind = 'convinced' | 'almost' | 'not'

export interface Verdict extends Partial<BrainVerdict> {
  verdict: VerdictKind
  /** Shalabai's reply (LLM or reply bank) */
  reply?: string
  /** static clip id for the reply, if it is voiced */
  clip?: string
  /** surface words from the child's text that convinced (for the red underline) */
  matched: string[]
  source: 'llm' | 'brain'
}

/**
 * Online (AI on, «Режим аула» off) → /api/judge (LLM), 8 s timeout.
 * Error, timeout, no key, offline or «Режим аула» → the offline brain (src/offline-brain).
 */
export async function judge(lang: Lang, task: Task, explanation: string, attempt: number): Promise<Verdict> {
  const local = await brainJudge(lang, task, explanation, attempt, modelReady() ? { similarity: explanationSim } : {})
  const h = getHealth()
  if (h.online && h.llm && !aulOn()) {
    try {
      const r = await postJson<{ convinced: boolean; reply: string }>(
        '/api/judge',
        {
          lang,
          sentences: task.sentences,
          question: task.question,
          correct: task.correct,
          shalabai: task.shalabai,
          evidence: task.evidence,
          explanation,
          attempt,
        },
        8000,
      )
      return {
        ...local,
        verdict: r.convinced ? 'convinced' : local.verdict === 'almost' ? 'almost' : 'not',
        reply: r.reply,
        clip: undefined,
        source: 'llm',
      }
    } catch {
      /* timeout or provider down → offline brain */
    }
  }
  return { ...local, source: 'brain' }
}
