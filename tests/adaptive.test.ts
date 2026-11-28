import { describe, expect, it } from 'vitest'
import { TASKS } from '../src/content/tasks'
import { pickNext, skillScores } from '../src/lib/progress'
import { brainJudge } from '../src/offline-brain'

describe('content', () => {
  it('9 tasks, three per skill, every one with concepts in both languages', () => {
    expect(TASKS).toHaveLength(9)
    for (const sk of ['locate', 'integrate', 'evaluate']) expect(TASKS.filter((t) => t.skill === sk)).toHaveLength(3)
    for (const t of TASKS) for (const l of ['ru', 'kk'] as const) {
      expect(t[l].concepts?.length).toBeGreaterThan(0)
      expect(t[l].evidence).not.toContain(t[l].used)
      expect(t[l].evidence.every((i) => i >= 0 && i < t[l].sentences.length)).toBe(true)
    }
  })
})

describe('adaptivity', () => {
  it('starts with task order, then goes to the weakest skill', () => {
    expect(pickNext(TASKS, {}, -1)).toBe(0)
    const p = { t1: { id: 't1', skill: 'locate' as const, wrongClicks: 0, attempts: 1, done: true, at: 1 } }
    expect(TASKS[pickNext(TASKS, p, 0)].skill).toBe('integrate')
    const sc = skillScores(TASKS, p)
    expect(sc.locate).toBeGreaterThan(sc.integrate)
  })
})

describe('negation reach', () => {
  it('«Нет, на компьютере…» keeps the evidence (нет only reaches the next word)', async () => {
    const t9 = TASKS.find((t) => t.id === 't9')!
    const v = await brainJudge('ru', t9.ru, 'Нет, рисунки на компьютере не принимаются', 1, { rnd: () => 0 })
    expect(v.verdict).toBe('convinced')
  })
  it('t4: «звонки внутри сети бесплатные»', async () => {
    const t4 = TASKS.find((t) => t.id === 't4')!
    expect((await brainJudge('ru', t4.ru, 'Звонки внутри сети бесплатные', 1)).verdict).toBe('convinced')
    expect((await brainJudge('kk', t4.kk, 'Желі ішіндегі қоңырау тегін', 1)).verdict).toBe('convinced')
  })
})
