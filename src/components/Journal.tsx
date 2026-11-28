import { motion, useReducedMotion } from 'framer-motion'
import { TASKS, type Lang, type Skill } from '../content/tasks'
import { DICT } from '../i18n'
import { loadName, loadProgress } from '../lib/progress'

const CLASS: { name: string; marks: Record<Skill, number> }[] = [
  { name: 'Айгерім Б.', marks: { locate: 5, integrate: 4, evaluate: 3 } },
  { name: 'Нұрлан Е.', marks: { locate: 4, integrate: 3, evaluate: 2 } },
  { name: 'Дана К.', marks: { locate: 5, integrate: 4, evaluate: 4 } },
  { name: 'Тимур С.', marks: { locate: 4, integrate: 2, evaluate: 2 } },
  { name: 'Әсел Ж.', marks: { locate: 5, integrate: 3, evaluate: 3 } },
  { name: 'Арман М.', marks: { locate: 3, integrate: 3, evaluate: 2 } },
]
const BARS: [Skill, number][] = [
  ['locate', 78],
  ['integrate', 46],
  ['evaluate', 31],
]

export default function Journal({ lang }: { lang: Lang }) {
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const progress = loadProgress()
  const mine = TASKS.map((x) => progress[x.id]).filter(Boolean)
  const me = loadName()
  return (
    <div className="notebook journal">
      <span className="staple" style={{ top: '18%' }} aria-hidden="true" />
      <span className="staple" style={{ top: '76%' }} aria-hidden="true" />
      <div className="page left">
        <h2 className="page-title">{t.journalTitle}</h2>
        <div className="note-pencil">{t.journalNote}</div>
        <h3 style={{ fontWeight: 900, fontSize: 19, margin: '22px 0 0' }}>{t.journalBars}</h3>
        <div className="journal-bars">
          {BARS.map(([s, v], i) => (
            <div className="bar-row" key={s}>
              <div className="bar-label">
                <span>{t.skillName[s]}</span>
                <span>{v}%</span>
              </div>
              <div className="bar-track" role="img" aria-label={`${t.skillName[s]}: ${v}%`}>
                <motion.div
                  className={`bar-fill${v < 50 ? ' low' : ''}`}
                  style={{ width: `${v}%` }}
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: reduce ? 0 : 0.2 + i * 0.15, duration: 0.6, ease: [0.5, 0, 0.3, 1] }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="conclusion">{t.journalConclusion}</p>
        <div className="page-num">10</div>
      </div>
      <div className="page right">
        <h3 style={{ fontWeight: 900, fontSize: 22, margin: '0 0 8px' }}>{t.journalTable}</h3>
        <table className="jtable">
          <thead>
            <tr>
              <th>{t.journalStudent}</th>
              {BARS.map(([s]) => (
                <th key={s}>{t.skillName[s]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CLASS.map((s) => (
              <tr key={s.name}>
                <td className="name">{s.name}</td>
                {BARS.map(([k]) => (
                  <td key={k} className="mark">
                    {s.marks[k]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <h3 style={{ fontWeight: 900, fontSize: 22, margin: '30px 0 8px' }}>
          {t.journalThis}
          {me ? `: ${me}` : ''}
        </h3>
        {mine.length === 0 ? (
          <p className="note-pencil">{t.journalThisEmpty}</p>
        ) : (
          <table className="jtable">
            <tbody>
              {TASKS.map((x) => {
                const r = progress[x.id]
                return (
                  <tr key={x.id}>
                    <td className="name">{t.skillName[x.skill]}</td>
                    <td>{r ? `${r.wrongClicks} ${t.journalWrong}` : '—'}</td>
                    <td>{r ? `${r.attempts} ${t.journalTries}` : '—'}</td>
                    <td className="mark">{r?.done ? '5' : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <div className="page-num">11</div>
      </div>
    </div>
  )
}
