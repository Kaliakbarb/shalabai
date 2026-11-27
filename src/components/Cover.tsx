import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { LINES, type Lang } from '../content/tasks'
import { DICT } from '../i18n'
import { speak, unlockAudio } from '../lib/audio'
import Shalabai, { KoshkarMuiz, type Emotion } from './Shalabai'
import { Bubble, PaperTexture } from './bits'

interface Props {
  lang: Lang
  name: string
  onName: (n: string) => void
  onStart: () => void
}

export default function Cover({ lang, name, onName, onStart }: Props) {
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const [opened, setOpened] = useState(false)
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const [bubble, setBubble] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)

  const open = async () => {
    unlockAudio()
    if (opened) return
    setOpened(true)
    setEmotion('wave')
    const line = LINES[lang].greet
    setBubble(line)
    const sp = await speak(lang, line, 'greet', { live: false })
    await sp.ended
    setEmotion('smug')
  }

  const start = () => {
    unlockAudio()
    setClosing(true)
    setTimeout(onStart, reduce ? 0 : 640)
  }

  return (
    <div className="cover-scene">
      <div className="cover-wrap">
        <motion.div className="cover-peek" initial={reduce ? false : { x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5, duration: 0.5, ease: [0.3, 0, 0.2, 1] }}>
          <Shalabai emotion={emotion} size="100%" />
        </motion.div>
        <motion.button
          className="cover"
          onClick={open}
          aria-label={t.open}
          animate={closing ? { rotateY: -112, opacity: 0.2 } : { rotateY: 0, opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.62, ease: [0.5, 0, 0.3, 1] }}
        >
          <PaperTexture />
          <div className="cover-label">
            <div className="ln">{t.coverLabel1}</div>
            <div className="ln">{t.coverLabel2}</div>
            <div className="ln">{t.coverLabel3}</div>
            <div className="ln big">{t.coverLabel4}</div>
          </div>
          <svg className="cover-orn" viewBox="0 0 96 96" aria-hidden="true">
            <path d="M 92 30 V 92 H 30" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
            <g transform="translate(70 70) rotate(-45) scale(2.1)">
              <KoshkarMuiz width={0.75} />
            </g>
            <g transform="translate(86 46) rotate(-90) scale(1.1)">
              <KoshkarMuiz width={1.2} />
            </g>
            <g transform="translate(46 86) scale(1.1)">
              <KoshkarMuiz width={1.2} />
            </g>
          </svg>
        </motion.button>
      </div>

      <div className="cover-side">
        <Bubble text={bubble} className="cover-bubble" />
        <AnimatePresence mode="wait">
          {!opened ? (
            <motion.button key="open" className="sticker yellow" onClick={open} exit={{ opacity: 0 }} style={{ fontSize: 19, minHeight: 56 }}>
              {t.open}
            </motion.button>
          ) : (
            <motion.form
              key="slip"
              className="slip"
              initial={reduce ? false : { opacity: 0, y: 14, rotate: 4 }}
              animate={{ opacity: 1, y: 0, rotate: 1.5 }}
              transition={{ delay: reduce ? 0 : 0.4, duration: 0.4 }}
              onSubmit={(e) => {
                e.preventDefault()
                start()
              }}
            >
              <label htmlFor="teacher-name">{t.askName}</label>
              <input id="teacher-name" value={name} onChange={(e) => onName(e.target.value)} placeholder={t.namePh} autoComplete="given-name" maxLength={24} autoFocus />
              <button className="sticker blue" type="submit">
                {t.start}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
