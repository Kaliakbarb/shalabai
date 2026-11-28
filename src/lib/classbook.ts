/** Students added to the class journal by scanning their QR (stored on the teacher's device only). */
import type { Skill } from '../content/tasks'

export interface ClassStudent {
  name: string
  marks: Partial<Record<Skill, number>>
  attempts?: number
  at?: number
}
const KEY = 'shalabai.class.v1'

export function loadClass(): ClassStudent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
export function addStudent(s: ClassStudent) {
  const all = loadClass().filter((x) => x.name !== s.name)
  all.unshift({ ...s, at: Date.now() })
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, 40)))
  } catch {
    /* ignore */
  }
}
