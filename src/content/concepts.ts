/**
 * Offline-brain data for every task. Variants are written as phrases; the matcher compiles them through the
 * same normalise → stem pipeline as the child's text (tests/brain.test.ts pins the compiled forms).
 * Kazakh variants: please have a native speaker review them (see DECISIONS.md).
 */
import type { Concept, WrongConcept } from '../offline-brain/concepts'

export interface TaskConcepts {
  concepts: Concept[]
  wrong: WrongConcept[]
  ask: { ru: { answer: string; evidence: string }; kk: { answer: string; evidence: string } }
}

export const CONCEPTS: Record<string, TaskConcepts> = {
  t1: {
    concepts: [
      { id: 'time', kind: 'answer', weight: 1, variants: { ru: ['8:45', '45мин', '45', 'без пятнадцати девять'], kk: ['8:45', '45мин', '45'] } },
      {
        id: 'weekend',
        kind: 'evidence',
        weight: 1.2,
        variants: {
          ru: ['суббота', 'воскресенье', 'выходные', 'выходной', 'третья строка', '3 строка'],
          kk: ['сенбі', 'жексенбі', 'демалыс', 'үшінші жол', '3 жол'],
        },
      },
      {
        id: 'other-schedule',
        kind: 'reason',
        weight: 0.8,
        variants: {
          ru: ['другое расписание', 'свое расписание', 'отдельное расписание', 'другое время', 'раньше', 'своя строка', 'не будни'],
          kk: ['басқа кесте', 'бөлек кесте', 'басқа уақыт', 'ертерек', 'бөлек жол', 'жұмыс күні емес'],
        },
      },
    ],
    wrong: [{ id: 'weekdays', variants: { ru: ['будни', '7:30', '12:00', '4 часа'], kk: ['жұмыс күндері', '7:30', '12:00', '4 сағат'] } }],
    ask: {
      ru: { answer: 'А ждать-то сколько?', evidence: 'А какой сегодня день-то?' },
      kk: { answer: 'Ал қанша күтеді?', evidence: 'Бүгін қай күн өзі?' },
    },
  },
  t2: {
    concepts: [
      {
        id: 'half',
        kind: 'answer',
        weight: 1,
        variants: { ru: ['половина', 'половинка', 'пол ложки', 'полложки', '0,5'], kk: ['жарты', '0,5', 'жарты қасық'] },
      },
      {
        id: 'halve',
        kind: 'evidence',
        weight: 1.2,
        variants: { ru: ['вдвое', 'в два раза', 'в 2 раза', 'уменьшить', 'меньше', 'пятая строка', '5 строка'], kk: ['екі есе', 'азайт', 'аз', 'бесінші жол', '5 жол'] },
      },
      { id: 'seedlings', kind: 'reason', weight: 1, variants: { ru: ['рассада', 'для рассады', 'не взрослые'], kk: ['көшет', 'көшетке', 'үлкен емес'] } },
    ],
    wrong: [{ id: 'full-spoon', variants: { ru: ['1 ложка', 'одна ложка', 'столовая ложка на 10 литров'], kk: ['1 ас қасық', 'бір қасық', '1 қасық'] } }],
    ask: {
      ru: { answer: 'И сколько ложек тогда?', evidence: 'А где написано, что для рассады по-другому?' },
      kk: { answer: 'Сонда қанша қасық?', evidence: 'Көшет туралы қай жерде жазылған?' },
    },
  },
  t3: {
    concepts: [
      {
        id: 'pump',
        kind: 'answer',
        weight: 1,
        variants: { ru: ['колонка', 'у колонки', 'возле школы', 'у школы'], kk: ['колонка', 'мектеп жанында', 'мектеп'] },
      },
      {
        id: 'other-streets',
        kind: 'evidence',
        weight: 1.2,
        variants: { ru: ['остальные улицы', 'остальных', 'других улиц', 'другие улицы', 'пятая строка'], kk: ['басқа көшелер', 'басқа', 'бесінші жол'] },
      },
      {
        id: 'only-two',
        kind: 'reason',
        weight: 1,
        variants: {
          ru: ['только', 'не всем', 'не ко всем', 'не везде', 'две улицы', 'абая и байтурсынова', 'нет сейфуллина'],
          kk: ['тек', 'бәріне емес', 'екі көше', 'абай мен байтұрсынов'],
        },
      },
    ],
    wrong: [{ id: 'truck-for-all', variants: { ru: ['машина привезет', 'привезут', 'всем', 'подвезут'], kk: ['көлік әкеледі', 'бәріне', 'жеткізіледі'] } }],
    ask: {
      ru: { answer: 'А где тогда им брать воду?', evidence: 'А где в тексте про другие улицы?' },
      kk: { answer: 'Онда суды қайдан алады?', evidence: 'Басқа көшелер туралы мәтінде қай жерде?' },
    },
  },
}
