import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { LINES, TASKS, type Lang } from '../content/tasks'
import { DICT, todayLabel } from '../i18n'
import { speak, stopSpeech } from '../lib/audio'
import Shalabai, { type Emotion } from './Shalabai'
import { Bubble } from './bits'

export default function Diary({ lang, name, onAgain, onOwn }: { lang: Lang; name: string; onAgain: () => void; onOwn: () => void }) {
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
            {TASKS.map((x, i) => (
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
        <div className="sh-head">
          <div className="sh-portrait">
            <Shalabai emotion={emotion} size="100%" />
          </div>
          <Bubble text={bubble} />
        </div>
        <div className="done-row" style={{ marginTop: 28, flexDirection: 'row', flexWrap: 'wrap' }}>
          <button className="sticker blue" onClick={onAgain}>
            {t.again}
          </button>
          <button className="sticker yellow" onClick={onOwn}>
            {t.ownText}
          </button>
        </div>
        <div className="page-num">9</div>
      </div>
    </>
  )
}
