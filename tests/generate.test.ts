import { describe, expect, it } from 'vitest'
import { generateOffline, splitSentences } from '../src/offline-brain/generate'
import { brainJudge } from '../src/offline-brain'

const library =
  'Городская библиотека работает со вторника по субботу с 10:00 до 19:00. В воскресенье библиотека открыта до 16:00, понедельник — выходной. Читатели младше 14 лет могут взять домой не больше трёх книг. Взрослые читатели берут до пяти книг. Книги выдаются на 14 дней.'
const pool = 'Бассейн открыт каждый день. Взрослый билет стоит 1 500 тенге. Детский билет стоит 800 тенге. Шапочка обязательна для всех.'
const contest =
  'Конкурс рисунков проводится в школе. Участвовать могут только ученики пятых классов. Работы принимают в кабинете рисования. Победителей наградят грамотами.'
const plain = 'Осень пришла. Листья пожелтели. Птицы улетают на юг.'
const kk = 'Кітапхана сейсенбіден сенбіге дейін 10:00-ден 19:00-ге дейін жұмыс істейді. Жексенбіде кітапхана 16:00-ге дейін ашық. Дүйсенбі — демалыс күні. Кітаптар 14 күнге беріледі.'

describe('offline generator', () => {
  it('splits sentences', () => expect(splitSentences(library)).toHaveLength(5))
  it('library: swaps a time for another time from the text', () => {
    const r = generateOffline(library, 'ru')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.task.evidence).toHaveLength(1)
    expect(r.task.evidence).not.toContain(r.task.used)
    expect(r.task.shalabai).not.toContain(r.task.sentences[r.task.evidence[0]])
    expect(r.task.question).toMatch(/Найди строку/)
  })
  it('pool: swaps a price', () => {
    const r = generateOffline(pool, 'ru')
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.task.concede).toMatch(/1 500|800/)
  })
  it('contest: drops «только»', () => {
    const r = generateOffline(contest, 'ru')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.task.sentences[r.task.evidence[0]]).toMatch(/только/)
    expect(r.task.shalabai).not.toMatch(/только/)
  })
  it('plain text: nothing to hook on', () => {
    const r = generateOffline(plain, 'ru')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toMatch(/не за что зацепиться/)
  })
  it('Kazakh text works and the brain can judge it', async () => {
    const r = generateOffline(kk, 'kk')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const T = r.task.sentences[r.task.evidence[0]]
    const orig = r.task.concepts![0].variants.kk[0]
    const v = await brainJudge('kk', r.task, `${T} — онда ${orig} деп жазылған`, 1, { rnd: () => 0 })
    expect(v.verdict).toBe('convinced')
  })
  it('the same text always gives the same task', () => {
    const a = generateOffline(library, 'ru')
    const b = generateOffline(library, 'ru')
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
})
