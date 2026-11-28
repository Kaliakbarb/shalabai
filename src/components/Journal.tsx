import { motion, useReducedMotion } from 'framer-motion'
import { TASKS, type Lang, type Skill } from '../content/tasks'
import { DICT } from '../i18n'
import { loadName, loadProgress } from '../lib/progress'
import { loadClass, type ClassStudent } from '../lib/classbook'
import PrepareOffline from './PrepareOffline'
import { ScanQr } from './QrJournal'
import { useState } from 'react'

const DEMO: ClassStudent[] = [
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

/** a bar drawn with a coloured pencil: rough outline + diagonal hatching */
function PencilBar({ value, color, delay }: { value: number; color: string; delay: number }) {
  const reduce = useReducedMotion()
  const W = 400
  const w = (W * value) / 100
  const lines = Math.floor(w / 7)
  return (
    <svg className="pencil-bar" viewBox={`0 0 ${W} 30`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`M 1 4 C ${W / 3} 2, ${(2 * W) / 3} 5, ${W - 1} 3 L ${W - 2} 27 C ${(2 * W) / 3} 28, ${W / 3} 26, 2 28 Z`} fill="none" stroke="#8A8F99" strokeWidth="1.2" />
      <motion.g initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ delay, duration: 0.8, ease: [0.5, 0, 0.3, 1] }}>
        {Array.from({ length: lines }).map((_, i) => (
          <path key={i} d={`M ${4 + i * 7} 26 L ${14 + i * 7} 5`} stroke={color} strokeWidth="2.6" strokeLinecap="round" opacity={0.85 - (i % 3) * 0.08} />
        ))}
        <path d={`M 3 5 L ${w} 4 M 3 26 L ${w - 2} 26.5`} stroke={color} strokeWidth="1.6" opacity=".7" />
      </motion.g>
    </svg>
  )
}

export default function Journal({ lang }: { lang: Lang }) {
  const t = DICT[lang]
  const progress = loadProgress()
  const mine = TASKS.map((x) => progress[x.id]).filter(Boolean)
  const me = loadName()
  const [, bump] = useState(0)
  const real = loadClass()
  return (
    <div className="notebook journal">
      <span className="staple" style={{ top: '18%' }} aria-hidden="true" />
      <span className="staple" style={{ top: '76%' }} aria-hidden="true" />
      <div className="page left ruled">
        <h2 className="page-title">{t.journalTitle}</h2>
        <div className="note-pencil">{t.journalNote}</div>
        <h3 className="journal-h">{t.journalBars}</h3>
        <div className="journal-bars">
          {BARS.map(([s, v], i) => (
            <div className="bar-row" key={s} role="img" aria-label={`${t.skillName[s]}: ${v}%`}>
              <div className="bar-label">
                <span>{t.skillName[s]}</span>
                <span>{v}%</span>
              </div>
              <PencilBar value={v} color={v < 50 ? '#D92B21' : '#1D3BB3'} delay={0.2 + i * 0.25} />
            </div>
          ))}
        </div>
        <p className="conclusion">{t.journalConclusion}</p>
        <div className="page-num">10</div>
      </div>
      <div className="page right ruled">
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
            {real.map((s) => (
              <tr key={'r' + s.name} className="real">
                <td className="name">
                  {s.name} <small>{t.qrAdded}</small>
                </td>
                {BARS.map(([k]) => (
                  <td key={k} className="mark">
                    {s.marks[k] ?? '·'}
                  </td>
                ))}
              </tr>
            ))}
            {DEMO.map((s) => (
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
        <h3 className="journal-h">
          {t.journalThis}
          {me ? `: ${me}` : ''}
        </h3>
        {mine.length === 0 ? (
          <p className="note-pencil">{t.journalThisEmpty}</p>
        ) : (
          <p className="journal-me">
            {TASKS.filter((x) => progress[x.id]?.done).length} / {TASKS.length} · {mine.reduce((s, r) => s + r.wrongClicks, 0)} {t.journalWrong} · {mine.reduce((s, r) => s + r.attempts, 0)} {t.journalTries}
          </p>
        )}
        <div className="journal-tools">
          <ScanQr lang={lang} onAdded={() => bump((x) => x + 1)} />
          <PrepareOffline lang={lang} />
        </div>
        <div className="page-num">11</div>
      </div>
    </div>
  )
}
