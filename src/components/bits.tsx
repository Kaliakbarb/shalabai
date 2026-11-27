import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../content/tasks'

export function Bubble({ text, className = '' }: { text: string | null; className?: string }) {
  return (
    <div className={`bubble ${className}`} aria-live="polite" style={{ visibility: text ? 'visible' : 'hidden' }}>
      <AnimatePresence mode="wait">
        {text && (
          <motion.div key={text} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** one barely-visible smudge on Shalabai's page */
export function Fingerprint() {
  return (
    <svg className="fingerprint" viewBox="0 0 46 56" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <ellipse key={i} cx={23} cy={28} rx={6 + i * 3.4} ry={8 + i * 4} fill="none" stroke="var(--ink)" strokeWidth={1.6} strokeDasharray={i % 2 ? '7 3' : '12 2'} transform={`rotate(${-12 + i} 23 28)`} />
      ))}
    </svg>
  )
}

export function HandCircle() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M26 4 C 38 5, 45 14, 44 25 C 43 37, 33 45, 22 44 C 11 43, 4 34, 5 23 C 6 12, 15 5, 28 6" fill="none" stroke="var(--blue)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** feTurbulence ink texture for the blue teacher's stamp */
export function StampFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="stamp-ink">
        <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="4" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" result="holes" />
        <feComposite in="SourceGraphic" in2="holes" operator="in" />
      </filter>
    </svg>
  )
}

export function PaperTexture() {
  return (
    <svg className="texture" aria-hidden="true">
      <filter id="cardboard">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="7" />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.16 0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#cardboard)" />
    </svg>
  )
}

export function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M4 11 H 9 L 15 5 V 23 L 9 17 H 4 Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      {on ? (
        <>
          <path d="M19 10 C 21 12, 21 16, 19 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 6.5 C 26 10, 26 18, 22 21.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <path d="M19 10 L 25 18 M25 10 L 19 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  )
}

export function ThemeIcon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M18 17 C 11 17, 7 11, 10 4 C 5 5, 3 10, 4 14 C 5 20, 12 24, 18 21 C 20 20, 21 19, 22 17 C 21 17, 19 17, 18 17 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M9 21 H 17 M10 24 H 16 M13 3 C 8 3, 6 7, 7 11 C 8 14, 10 15, 10 18 H 16 C 16 15, 18 14, 19 11 C 20 7, 18 3, 13 3 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ------------------------------------------------------- speech to text */
type SR = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>; resultIndex: number }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}
const SRClass = (): (new () => SR) | null =>
  (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ||
  (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition ||
  null

export function MicButton({ lang, onText, labels }: { lang: Lang; onText: (s: string) => void; labels: [string, string] }) {
  const [on, setOn] = useState(false)
  const rec = useRef<SR | null>(null)
  const Cls = typeof window !== 'undefined' ? SRClass() : null
  useEffect(() => () => rec.current?.stop(), [])
  if (!Cls) return null
  const toggle = () => {
    if (on) {
      rec.current?.stop()
      return
    }
    const r = new Cls()
    r.lang = lang === 'kk' ? 'kk-KZ' : 'ru-RU'
    r.interimResults = false
    r.continuous = false
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript)
    }
    r.onend = () => setOn(false)
    r.onerror = () => setOn(false)
    rec.current = r
    try {
      r.start()
      setOn(true)
    } catch {
      setOn(false)
    }
  }
  return (
    <button type="button" className="mic" aria-pressed={on} aria-label={on ? labels[1] : labels[0]} title={on ? labels[1] : labels[0]} onClick={toggle}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <rect x="7.5" y="2" width="7" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M4 10 C 4 15, 8 17, 11 17 C 14 17, 18 15, 18 10 M11 17 V 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  )
}
