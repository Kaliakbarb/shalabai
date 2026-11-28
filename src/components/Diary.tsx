import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { LINES, type Lang } from '../content/tasks'
import { DICT, todayLabel } from '../i18n'
import { speak, stopSpeech } from '../lib/audio'
import Shalabai, { type Emotion } from './Shalabai'
import { Bubble } from './bits'
import { GiveQr } from './QrJournal'

export default function Diary({ lang, name, onAgain, onOwn, onMore }: { lang: Lang; name: string; onAgain: () => void; onOwn: () => void; onMore?: () => void }) {
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const [emotion, setEmotion] = useState<Emotion>('happy')
  const [bubble, setBubble] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    ;(async () => {
      await new Promise((r) => setTimeout(r, 700))
      if (!alive) return
      setBubble(LINES[lang].final)
      setEmotion('wave')
      const sp = await speak(lang, LINES[lang].final, 'final', { live: false })
      await sp.ended
      if (alive) setEmotion('happy')
    })()
    return () => {
      alive = false
      stopSpeech()
    }
  }, [lang])
  return (
    <>
      <div className="notebook">
      <span className="staple" style={{ top: '18%' }} aria-hidden="true" />
      <span className="staple" style={{ top: '76%' }} aria-hidden="true" />
      <div className="page left">
        <div className="margin-date">{todayLabel(lang)}</div>
        <h2 className="page-title">{t.diaryTitle}</h2>
        <table className="diary-table">
          <thead>
            <tr>
              <th>{t.diarySubject}</th>
              <th>{t.diaryWas}</th>
              <th>{t.diaryNow}</th>
            </tr>
          </thead>
          <tbody>
            {(['locate', 'integrate', 'evaluate'] as const).map((sk) => ({ id: sk, skill: sk })).map((x, i) => (
              <tr key={x.id}>
                <td>{t.skillName[x.skill]}</td>
                <td className="g">
                  <s>2</s>
                </td>
                <td className="g">
                  <motion.span style={{ display: 'inline-block' }} initial={reduce ? false : { scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduce ? 0 : 0.5 + i * 0.35, duration: 0.25 }}>
                    5
                  </motion.span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="signature">{t.checkedBy(name || t.nameFallback)}</div>
        <div className="note-pencil">
          {t.dateWord}: {todayLabel(lang)}
        </div>
        <div className="page-num">8</div>
      </div>
      <div className="page right">
        <p className="classwork">{t.diaryTitle}</p>
        <div className="done-row" style={{ marginTop: 18 }}>
          {onMore && (
            <button className="sticker blue" onClick={onMore}>
              {t.moreTasks}
            </button>
          )}
          <button className="sticker" onClick={onAgain}>
            {t.again}
          </button>
          <GiveQr lang={lang} name={name} />
          <button className="sticker yellow" onClick={onOwn}>
            {t.ownText}
          </button>
        </div>
        <div className="page-num">9</div>
      </div>
      </div>
      <aside className="seat" aria-label="Шалабай">
        <Bubble text={bubble} />
        <div className="seat-figure">
          <Shalabai emotion={emotion} size="100%" />
        </div>
      </aside>
    </>
  )
}
