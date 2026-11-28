import { motion, useReducedMotion } from 'framer-motion'
import { useRef, useState } from 'react'
import { LINES, type Lang } from '../content/tasks'
import { DICT } from '../i18n'
import { speak, stopSpeech, unlockAudio } from '../lib/audio'
import Shalabai, { KoshkarMuiz, type Emotion } from './Shalabai'
import { Bubble, PaperTexture } from './bits'
import { DeskPen } from './DeskObjects'

interface Props {
  lang: Lang
  name: string
  onName: (n: string) => void
  onStart: () => void
}

/** The closed notebook on the desk. The teacher signs the label, then pulls the bookmark. */
export default function Cover({ lang, name, onName, onStart }: Props) {
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const greeted = useRef(false)
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const [bubble, setBubble] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)

  const greet = async () => {
    unlockAudio()
    if (greeted.current) return
    greeted.current = true
    setEmotion('wave')
    const line = LINES[lang].greet
    setBubble(line)
    const sp = await speak(lang, line, 'greet', { live: false })
    await sp.ended
    setEmotion('smug')
  }

  const open = () => {
    unlockAudio()
    stopSpeech()
    setClosing(true)
    setTimeout(onStart, reduce ? 0 : 640)
  }

  return (
    <main className="cover-stage" onPointerDownCapture={() => void greet()} onKeyDownCapture={() => void greet()} onFocusCapture={() => void greet()}>
      {/* things lying on the desk around the closed notebook */}
      <div className="cover-decor" aria-hidden="true">
        <div className="decor-pen">
          <DeskPen lifted={false} />
        </div>
        <svg className="decor-eraser obj" width="86" height="46" viewBox="0 0 64 34">
          <rect x="2" y="5" width="38" height="24" rx="4" fill="#D92B21" stroke="#14203F" strokeWidth="2" />
          <rect x="36" y="5" width="26" height="24" rx="4" fill="#1D3BB3" stroke="#14203F" strokeWidth="2" />
        </svg>
        <svg className="decor-ruler obj" viewBox="0 0 300 40" width="300" height="40">
          <rect x="1" y="3" width="298" height="34" rx="3" fill="#FFE58A" stroke="#14203F" strokeWidth="2" />
          {Array.from({ length: 29 }).map((_, k) => (
            <path key={k} d={`M ${10 + k * 10} 3 V ${k % 5 === 0 ? 15 : 10}`} stroke="#14203F" strokeWidth={k % 5 === 0 ? 1.6 : 1} />
          ))}
        </svg>
      </div>
      <div className="cover-wrap">
        <motion.div
          className="cover-peek"
          initial={reduce ? false : { x: -70, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.5, ease: [0.3, 0, 0.2, 1] }}
        >
          <Shalabai emotion={emotion} size="100%" desk={false} />
        </motion.div>
        {bubble && <Bubble text={bubble} className="cover-bubble" />}
        <motion.div
          className="cover"
          animate={closing ? { rotateY: -112, opacity: 0.2 } : { rotateY: 0, opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.62, ease: [0.5, 0, 0.3, 1] }}
        >
          <PaperTexture />
          <form
            className="cover-label"
            onSubmit={(e) => {
              e.preventDefault()
              open()
            }}
          >
            <div className="ln">{t.coverLabel1}</div>
            <div className="ln">{t.coverLabel2}</div>
            <div className="ln">{t.coverLabel3}</div>
            <div className="ln big">{t.coverLabel4}</div>
            <label className="checker">
              <span>{t.checkedByLabel}</span>
              <input value={name} onChange={(e) => onName(e.target.value)} placeholder="________" aria-label={t.askName} autoComplete="given-name" maxLength={24} />
            </label>
          </form>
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
        </motion.div>
        {!closing && (
          <motion.button className="bookmark" onClick={open} initial={reduce ? false : { x: -40 }} animate={{ x: 0 }} transition={{ delay: 0.3 }}>
            {t.coverOpen}
          </motion.button>
        )}
      </div>
    </main>
  )
}
