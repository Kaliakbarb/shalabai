/**
 * Step 6: what Shalabai says back. 3–4 lines per intent/verdict in RU and KZ, in character
 * (cocky, funny, kind 8th-grader), never the same line twice in a row.
 * Lines without substitutions are voiced (public/audio/{lang}/bank.{key}.{i}.mp3) when the clip exists.
 */
import type { Lang } from './normalize'

export type ReplyKey = 'just_wrong' | 'answer_only' | 'idk' | 'off_topic' | 'rude' | 'not' | 'agrees' | 'almost' | 'convinced'

export const BANK: Record<ReplyKey, Record<Lang, string[]>> = {
  just_wrong: {
    ru: ['Неправ? А доказательства где? Покажи в тексте!', 'Просто «неправ» не считается. Объясни, почему!', 'Так нечестно, учитель. Скажи, что именно не так!', 'Ха! Сказать «неправ» каждый может.'],
    kk: ['Қателестің дейсің бе? Дәлелің қайда? Мәтіннен көрсет!', 'Жай «қате» деу жеткіліксіз. Неге екенін түсіндір!', 'Ұстаз, бұл әділ емес. Нақты не қате, айтшы!', 'Ха! «Қате» деп кез келген адам айта алады.'],
  },
  answer_only: {
    ru: ['Ответ-то ты знаешь. А доказать сможешь?', 'Хм, звучит уверенно. А в тексте это где?', 'Может, и так. А откуда ты это взял?'],
    kk: ['Жауабын білесің екен. Дәлелдей аласың ба?', 'Хм, сенімді естіледі. Мәтінде қай жерде?', 'Мүмкін солай шығар. Оны қайдан алдың?'],
  },
  idk: {
    ru: ['Не знаешь? А я вот знаю! Наверное...', 'Тогда я прав! Или нет? Посмотри ещё раз в текст.', 'Учитель не знает? Это что-то новенькое!'],
    kk: ['Білмейсің бе? Ал мен білемін! Шамасы...', 'Онда мен дұрыспын! Әлде жоқ па? Мәтінге тағы қара.', 'Ұстаз білмей ме? Бұл жаңалық қой!'],
  },
  off_topic: {
    ru: ['Это ты вообще про что? Мы же про текст!', 'Интересно, но к заданию не относится.', 'Э-э, давай вернёмся к тексту?'],
    kk: ['Сен не туралы айтып тұрсың? Біз мәтін туралы ғой!', 'Қызық, бірақ тапсырмаға қатысы жоқ.', 'Ә-ә, мәтінге оралайық па?'],
  },
  rude: {
    ru: ['Эй, полегче! Я тоже учусь. Лучше объясни по тексту.', 'Обзываться не по-учительски! Где доказательство?', 'Всё, обиделся. Ладно, шучу. Объясни нормально!'],
    kk: ['Әй, ақырын! Мен де үйреніп жатырмын. Мәтін бойынша түсіндір.', 'Ұстазға ұрсу жараспайды! Дәлел қайда?', 'Болды, ренжідім. Жарайды, қалжың. Дұрыстап түсіндірші!'],
  },
  not: {
    ru: ['Не-а, не убедил. Я всё равно думаю, что прав.', 'Что-то не сходится. Попробуй объяснить по-другому.', 'Мимо! Где в тексте это написано?'],
    kk: ['Жоқ, сендірмедің. Бәрібір менікі дұрыс сияқты.', 'Бірдеңе сәйкес келмейді. Басқаша түсіндіріп көр.', 'Қате кетті! Мәтінде қай жерде жазылған?'],
  },
  agrees: {
    ru: ['Вот! Ты тоже так думаешь! Значит, я прав.', 'Ага, и я про то же! Ставь пятёрку.'],
    kk: ['Міне! Сен де солай ойлайсың! Демек мен дұрыспын.', 'Иә, мен де соны айтам! Бесті қой.'],
  },
  /** + the task's question about what is missing (ask.answer / ask.evidence) */
  almost: {
    ru: ['Ну допустим.', 'Хм, уже теплее.', 'Почти убедил.'],
    kk: ['Мейлі делік.', 'Хм, жақындадың.', 'Сендіре жаздадың.'],
  },
  /** {w} = the child's words that convinced him */
  convinced: {
    ru: ['Ты сказал {w}. Убедил!', '{w} — вот это аргумент. Сдаюсь!', 'Ладно, {w} меня добило. Ты прав!'],
    kk: ['Сен {w} дедің. Сендірдің!', '{w} — міне, дәлел. Берілемін!', 'Жарайды, {w} мені тоқтатты. Сен дұрыссың!'],
  },
}

/** voiced bank lines (no substitutions) */
export const VOICED_KEYS: ReplyKey[] = ['just_wrong', 'answer_only', 'idk', 'off_topic', 'rude', 'not', 'agrees', 'almost']

const lastIdx = new Map<string, number>()
/** tests start from a clean slate */
export const resetPick = () => lastIdx.clear()

/** pick a line, never the same one twice in a row */
export function pick(key: ReplyKey, lang: Lang, rnd: () => number = Math.random): { text: string; idx: number } {
  const list = BANK[key][lang]
  const k = key + lang
  let i = Math.floor(rnd() * list.length)
  if (list.length > 1 && i === lastIdx.get(k)) i = (i + 1) % list.length
  lastIdx.set(k, i)
  return { text: list[i], idx: i }
}

export const clipFor = (key: ReplyKey, idx: number) => (VOICED_KEYS.includes(key) ? `bank.${key}.${idx}` : undefined)

export function quoteList(words: string[], lang: Lang): string {
  const q = words.slice(0, 2).map((w) => `«${w}»`)
  return q.length === 2 ? `${q[0]} ${lang === 'kk' ? 'және' : 'и'} ${q[1]}` : q[0] ?? ''
}
