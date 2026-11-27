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
