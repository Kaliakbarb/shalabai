import type { Skill } from '../content/tasks'

export interface TaskResult {
  id: string
  skill: Skill
  wrongClicks: number
  attempts: number
  done: boolean
  at: number
}

const KEY = 'shalabai.progress.v1'
const NAME = 'shalabai.name'

export function loadProgress(): Record<string, TaskResult> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

export function saveResult(r: TaskResult) {
  try {
    const all = loadProgress()
    all[r.id] = r
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* private mode */
  }
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function loadName(): string {
  try {
    return localStorage.getItem(NAME) || ''
  } catch {
    return ''
  }
}
export function saveName(n: string) {
  try {
    localStorage.setItem(NAME, n)
  } catch {
    /* ignore */
  }
}

/** quality of one solved task: 1 for a clean solve, lower with failed explanations and misses */
export const quality = (r: TaskResult) => (r.done ? 1 / (1 + Math.max(0, r.attempts - 1) * 0.5 + r.wrongClicks * 0.25) : 0)

/** success share per skill (0..1) over that skill's tasks */
export function skillScores(tasks: { id: string; skill: Skill }[], progress: Record<string, TaskResult>): Record<Skill, number> {
  const out = { locate: 0, integrate: 0, evaluate: 0 } as Record<Skill, number>
  for (const sk of Object.keys(out) as Skill[]) {
    const ts = tasks.filter((t) => t.skill === sk)
    out[sk] = ts.length ? ts.reduce((s, t) => s + (progress[t.id] ? quality(progress[t.id]) : 0), 0) / ts.length : 1
  }
  return out
}

/** adaptivity: the next task is an unsolved one of the weakest skill (ties → task order) */
export function pickNext(tasks: { id: string; skill: Skill }[], progress: Record<string, TaskResult>, current: number): number {
  const sc = skillScores(tasks, progress)
  const open = tasks.map((t, i) => ({ t, i })).filter(({ t, i }) => !progress[t.id]?.done && i !== current)
  if (!open.length) return -1
  open.sort((a, b) => sc[a.t.skill] - sc[b.t.skill] || a.i - b.i)
  return open[0].i
}
