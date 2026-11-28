/**
 * Step 2: light stemmers. Deterministic suffix stripping, stem never shorter than 3 letters.
 * Numbers, times ("8:45") and minute tokens ("45мин") pass through untouched.
 */
import type { Lang } from './normalize'

const RU_ENDINGS = [
  'иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ых', 'их', 'ым', 'им', 'ою', 'ею',
  'ешь', 'ете', 'ует', 'уют', 'ает', 'яет', 'ают', 'яют', 'ишь', 'ите', 'ила', 'ыла', 'ела', 'ило', 'ыло', 'ело',
  'или', 'ыли', 'ели', 'ать', 'ять', 'еть', 'ить', 'уть', 'ешь',
  'ой', 'ей', 'ую', 'юю', 'ая', 'яя', 'ые', 'ие', 'ый', 'ий', 'ов', 'ев', 'ах', 'ях', 'ом', 'ем', 'ам', 'ям',
  'ет', 'ит', 'ут', 'ют', 'ат', 'ят', 'ть', 'ла', 'ли', 'ло',
  'у', 'ю', 'а', 'я', 'ы', 'и', 'е', 'о', 'й', 'ь',
].sort((a, b) => b.length - a.length)

const isPlain = (w: string) => /^[\p{L}]+$/u.test(w)

export function stemRu(w: string): string {
  if (!isPlain(w)) return w
  let s = w
  if ((s.endsWith('ся') || s.endsWith('сь')) && s.length - 2 >= 3) s = s.slice(0, -2)
  for (const e of RU_ENDINGS) {
    if (s.endsWith(e) && s.length - e.length >= 3) return s.slice(0, -e.length)
  }
  return s
}

/* Kazakh: strip case, then possessive, then plural (the morphology goes root+plural+possessive+case) */
const KK_CASE = [
  'ның', 'нің', 'дың', 'дің', 'тың', 'тің', 'нан', 'нен', 'дан', 'ден', 'тан', 'тен', 'нда', 'нде', 'нға', 'нге',
  'мен', 'бен', 'пен', 'ға', 'ге', 'қа', 'ке', 'на', 'не', 'да', 'де', 'та', 'те', 'ды', 'ді', 'ты', 'ті', 'ны', 'ні', 'н', 'а', 'е',
].sort((a, b) => b.length - a.length)
const KK_POSS = ['ымыз', 'іміз', 'ыңыз', 'іңіз', 'мыз', 'міз', 'ңыз', 'ңіз', 'сы', 'сі', 'ым', 'ім', 'ың', 'ің', 'м', 'ң', 'ы', 'і'].sort(
  (a, b) => b.length - a.length,
)
const KK_PLURAL = ['лар', 'лер', 'дар', 'дер', 'тар', 'тер']

function strip(s: string, list: string[]): string {
  for (const e of list) if (s.endsWith(e) && s.length - e.length >= 3) return s.slice(0, -e.length)
  return s
}

export function stemKk(w: string): string {
  if (!isPlain(w)) return w
  let s = w
  // two rounds: «колонкадан» → колонка → колонк, the same stem as «колонка»
  for (let round = 0; round < 2; round++) {
    const before = s
    s = strip(s, KK_CASE)
    s = strip(s, KK_POSS)
    s = strip(s, KK_PLURAL)
    if (s === before) break
  }
  return s
}

export const stem = (w: string, lang: Lang) => (lang === 'kk' ? stemKk(w) : stemRu(w))
