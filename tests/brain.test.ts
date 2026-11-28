import { beforeEach, describe, expect, it } from 'vitest'
import { resetPick } from '../src/offline-brain/replies'
import { normalize } from '../src/offline-brain/normalize'
import { stemKk, stemRu } from '../src/offline-brain/stem'
import { matchConcepts } from '../src/offline-brain/concepts'
import { brainJudge } from '../src/offline-brain'
import { TASKS, type Lang } from '../src/content/tasks'
import ru from './fixtures/judge.ru.json'
import kk from './fixtures/judge.kk.json'

describe('normalize', () => {
  const cases: [string, Lang, string][] = [
    ['Автобус в 8.45!', 'ru', 'автобус в 8:45'],
    ['в 8 45', 'ru', 'в 8:45'],
    ['в восемь сорок пять', 'ru', 'в 8:45'],
    ['сегіз қырық бес', 'kk', '8:45'],
    ['сегіз қырық бесте келеді', 'kk', '8:45 келеді'],
    ['ждать 45 мин', 'ru', 'ждать 45мин'],
    ['ждать сорок пять минут', 'ru', 'ждать 45мин'],
    ['билет 1 200 ₸', 'ru', 'билет 1200'],
    ['две тысячи', 'ru', '2000'],
    ['тысяча двести', 'ru', '1200'],
    ['8:45-те', 'kk', '8:45'],
    ['онда ештеңе жоқ', 'kk', 'онда ештеңе жоқ'],
    ['Ёлка, ёж.', 'ru', 'елка еж'],
    ['қырық бес минут', 'kk', '45мин'],
  ]
  for (const [inp, lang, out] of cases) it(`${inp} → ${out}`, () => expect(normalize(inp, lang)).toBe(out))
})

describe('stem', () => {
  const ru: [string, string][] = [
    ['суббота', 'суббот'], ['субботу', 'суббот'], ['субботы', 'суббот'], ['выходные', 'выходн'], ['выходной', 'выходн'],
    ['рассада', 'рассад'], ['рассады', 'рассад'], ['колонка', 'колонк'], ['колонки', 'колонк'], ['половина', 'половин'],
    ['половину', 'половин'], ['школы', 'школ'], ['остальных', 'остальн'], ['машиной', 'машин'], ['будни', 'будн'],
  ]
  const kz: [string, string][] = [
    ['сенбі', 'сенб'], ['сенбіде', 'сенб'], ['көшет', 'көшет'], ['көшетке', 'көшет'], ['көшеттің', 'көшет'],
    ['колонка', 'колонк'], ['колонкадан', 'колонк'], ['мектеп', 'мектеп'], ['мектепке', 'мектеп'], ['күндері', 'күн'],
    ['күні', 'күн'], ['жолда', 'жол'], ['жолы', 'жол'],
  ]
  // aggressive but consistent: every form of a word lands on the same stem
  const families = [
    ['көше', 'көшелер', 'көшелердің', 'көшеде'],
    ['тұрғын', 'тұрғындары', 'тұрғындарға'],
  ]
  for (const f of families) it(`kk family ${f.join('/')}`, () => expect(new Set(f.map(stemKk)).size).toBe(1))
  for (const [w, s] of ru) it(`ru ${w} → ${s}`, () => expect(stemRu(w)).toBe(s))
  for (const [w, s] of kz) it(`kk ${w} → ${s}`, () => expect(stemKk(w)).toBe(s))
  it('never shorter than 3 letters', () => {
    expect(stemRu('она')).toBe('она')
    expect(stemKk('есе')).toBe('есе')
  })
})

describe('negation', () => {
  const t1 = TASKS[0]
  it('«Не будни, а суббота» counts as «суббота», not «будни»', () => {
    const { hits } = matchConcepts('Не будни, а суббота', 'Не будни, а суббота', 'ru', t1.ru.concepts!, t1.ru.wrongConcepts!)
    expect(hits.find((h) => h.id === 'weekend')?.negated).toBe(false)
    expect(hits.some((h) => h.kind === 'wrong' && !h.negated)).toBe(false)
  })
  it('«не суббота» is negated', () => {
    const { hits } = matchConcepts('сегодня не суббота', 'сегодня не суббота', 'ru', t1.ru.concepts!, [])
    expect(hits.find((h) => h.id === 'weekend')?.negated).toBe(true)
  })
  it('Kazakh negates after the word: «сенбі емес»', () => {
    const { hits } = matchConcepts('бүгін сенбі емес', 'бүгін сенбі емес', 'kk', t1.kk.concepts!, [])
    expect(hits.find((h) => h.id === 'weekend')?.negated).toBe(true)
  })
})

const byId = Object.fromEntries(TASKS.map((t) => [t.id, t]))
type Fx = { task: string; text: string; verdict: string; intent: string }

for (const [lang, fx] of [['ru', ru], ['kk', kk]] as [Lang, Fx[]][]) {
  describe(`fixtures ${lang}`, () => {
    let ok = 0
    for (const f of fx) {
      it(`${f.task}: «${f.text}» → ${f.verdict}/${f.intent}`, async () => {
        const v = await brainJudge(lang, byId[f.task][lang], f.text, 1, { rnd: () => 0 })
        if (v.verdict === f.verdict && v.intent === f.intent) ok++
        expect({ verdict: v.verdict, intent: v.intent }).toEqual({ verdict: f.verdict, intent: f.intent })
      })
    }
    it(`accuracy ${lang}`, () => {
      console.log(`[offline brain] ${lang}: ${ok}/${fx.length} explanations judged correctly`)
      expect(ok).toBe(fx.length)
    })
  })
}

describe('replies', () => {
  beforeEach(() => resetPick())
  it('almost names what is missing (the spec example)', async () => {
    const v = await brainJudge('ru', TASKS[0].ru, '45 минут', 1, { rnd: () => 0 })
    expect(v.reply).toBe('Ну допустим. А какой сегодня день-то?')
  })
  it('convinced quotes the child', async () => {
    const v = await brainJudge('ru', TASKS[0].ru, 'суббота, 8:45', 1, { rnd: () => 0 })
    expect(v.reply).toBe('Ты сказал «суббота» и «8:45». Убедил!')
    expect(v.matched).toEqual(['суббота', '8:45'])
  })
  it('never repeats a line twice in a row', async () => {
    const seen: string[] = []
    for (let i = 0; i < 6; i++) seen.push((await brainJudge('ru', TASKS[0].ru, 'Ты неправ', 1, { rnd: () => 0.1 })).reply)
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1])
  })
})
