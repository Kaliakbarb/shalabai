import type { Lang, Task } from '../content/tasks'
import { explanationSim } from './ml'
import { getHealth, postJson } from './net'

/** thresholds calibrated in scripts/calibrate-judge.ts (see DECISIONS.md) */
export const SIM_THRESHOLD: Record<Lang, number> = { ru: 0.86, kk: 0.87 }

export interface Verdict {
  convinced: boolean
  reply?: string
  source: 'llm' | 'keywords' | 'embeddings'
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')

export function keywordHit(task: Task, explanation: string): boolean {
  const e = norm(explanation)
  return task.keywords.some((k) => {
    const kk = norm(k).trim()
    if (!kk) return false
    if (/^\d+$/.test(kk)) return new RegExp(`(^|[^\\d:])${kk}($|[^\\d:])`).test(e)
    return e.includes(kk)
  })
}

export async function offlineJudge(lang: Lang, task: Task, explanation: string): Promise<Verdict> {
  if (keywordHit(task, explanation)) return { convinced: true, source: 'keywords' }
  const sim = await explanationSim(explanation, `${task.correct} ${task.concede}`)
  if (sim != null) return { convinced: sim >= SIM_THRESHOLD[lang], source: 'embeddings' }
  return { convinced: false, source: 'keywords' }
}

export async function judge(lang: Lang, task: Task, explanation: string, attempt: number): Promise<Verdict> {
  const h = getHealth()
  if (h.online && h.llm) {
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
        10000,
      )
      return { convinced: !!r.convinced, reply: r.reply, source: 'llm' }
    } catch {
      /* timeout or provider down → offline judge */
    }
  }
  return offlineJudge(lang, task, explanation)
}
