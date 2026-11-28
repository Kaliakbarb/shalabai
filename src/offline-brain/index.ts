/**
 * Offline brain — public entry. (Stage-1 stub: keyword matching; replaced by the full pipeline.)
 */
import type { Lang, Task } from '../content/tasks'

export type Intent = 'just_wrong' | 'answer_only' | 'idk' | 'off_topic' | 'rude' | 'reason'
export type Missing = 'answer' | 'evidence' | 'reason'

export interface BrainVerdict {
  verdict: 'convinced' | 'almost' | 'not'
  intent: Intent
  score: number
  matched: string[]
  missing?: Missing
  reply: string
  clip?: string
}

export async function brainJudge(_lang: Lang, task: Task, text: string, _attempt: number): Promise<BrainVerdict> {
  void _attempt
  void _lang
  const low = text.toLowerCase().replace(/ё/g, 'е')
  const matched: string[] = []
  for (const k of task.keywords) {
    const i = low.indexOf(k.toLowerCase())
    if (i < 0) continue
    let a = i
    let b = i + k.length
    while (a > 0 && /[\p{L}\d:]/u.test(text[a - 1])) a--
    while (b < text.length && /[\p{L}\d:]/u.test(text[b])) b++
    matched.push(text.slice(a, b))
  }
  const ok = matched.length > 0
  return {
    verdict: ok ? 'convinced' : 'not',
    intent: ok ? 'reason' : 'just_wrong',
    score: matched.length,
    matched,
    reply: ok ? task.concede : task.argue,
  }
}
