/**
 * Things lying on the desk. They are the interface: flat SVG, one contact shadow each (CSS .obj).
 */
import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

const INK = '#14203F'

/* ---------------------------------------------------------- language stickers */
export function LangStickers({ lang, onLang }: { lang: 'ru' | 'kk'; onLang: (l: 'ru' | 'kk') => void }) {
  const items: ['ru' | 'kk', string, number][] = [
    ['ru', 'RU', -7],
    ['kk', 'ҚАЗ', 5],
  ]
  return (
    <div className="lang-stickers" role="group" aria-label="Язык / Тіл">
      {items.map(([k, label, rot]) => (
        <button key={k} className={`obj sticker-round${lang === k ? ' on' : ''}`} style={{ rotate: `${rot}deg` }} aria-pressed={lang === k} onClick={() => onLang(k)}>
          {label}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------- «Режим аула» */
export function AulSwitch({ on, onToggle, label, note }: { on: boolean; onToggle: () => void; label: string; note: string }) {
  return (
    <button className={`aul${on ? ' on' : ''}`} role="switch" aria-checked={on} onClick={onToggle}>
      <svg className="obj" width="58" height="32" viewBox="0 0 58 32" aria-hidden="true">
        <rect x="2" y="4" width="54" height="24" rx="12" fill={on ? INK : '#FDFDFB'} stroke={INK} strokeWidth="2.4" />
        <motion.g initial={false} animate={{ x: on ? 26 : 0 }} transition={{ duration: 0.18 }}>
          <circle cx="16" cy="16" r="9" fill={on ? '#FFC93C' : '#D9DCE3'} stroke={INK} strokeWidth="2.2" />
          <path d="M 12.5 13 V 19 M 16 13 V 19 M 19.5 13 V 19" stroke={INK} strokeWidth="1.2" opacity=".5" />
        </motion.g>
      </svg>
      <span className="aul-label">
        {label}
        {on && <small>{note}</small>}
      </span>
    </button>
  )
}

/* --------------------------------------------------------------------- lamp */
export function Lamp({ night, onToggle, label }: { night: boolean; onToggle: () => void; label: string }) {
  return (
    <button className="desk-btn" onClick={onToggle} aria-label={label} title={label} aria-pressed={night}>
      <svg className="obj" width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
        <ellipse cx="14" cy="40" rx="10" ry="3.4" fill={INK} />
        <path d="M 14 39 L 18 22 L 30 14" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18" cy="22" r="2.6" fill="#FDFDFB" stroke={INK} strokeWidth="1.8" />
        <path d="M 24 8 L 40 6 L 42 20 Z" fill={night ? '#FFE58A' : '#1D3BB3'} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        {night && <path d="M 34 22 L 37 28 M 40 21 L 45 25" stroke="#FFC93C" strokeWidth="2.2" strokeLinecap="round" />}
      </svg>
    </button>
  )
}

/* ------------------------------------------------------------------ speaker */
export function Speaker({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button className="desk-btn" onClick={onToggle} aria-label={label} title={label} aria-pressed={on}>
      <svg className="obj" width="40" height="46" viewBox="0 0 40 46" aria-hidden="true">
        <rect x="6" y="4" width="28" height="38" rx="6" fill="#FDFDFB" stroke={INK} strokeWidth="2.4" />
        <circle cx="20" cy="27" r="8.5" fill="none" stroke={INK} strokeWidth="2.2" />
        <circle cx="20" cy="27" r="3" fill={INK} />
        <circle cx="20" cy="12" r="2.6" fill={INK} />
        {!on && <path d="M 4 6 L 36 40 M 36 6 L 4 40" stroke="#D92B21" strokeWidth="3" strokeLinecap="round" />}
      </svg>
    </button>
  )
}

/* ------------------------------------------------- journal & loose sheet (nav) */
export function DeskItem({ kind, label, active, onClick }: { kind: 'journal' | 'sheet' | 'book'; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button className={`desk-item${active ? ' active' : ''}`} onClick={onClick} aria-current={active ? 'page' : undefined}>
      <svg className="obj" width="50" height="40" viewBox="0 0 50 40" aria-hidden="true">
        {kind === 'journal' && (
          <>
            <rect x="4" y="3" width="42" height="34" rx="3" fill="#1B2A6B" stroke={INK} strokeWidth="2" />
            <rect x="4" y="3" width="7" height="34" fill="#14203F" />
            <rect x="17" y="12" width="22" height="12" rx="1.5" fill="#FDFDFB" />
            <path d="M 20 16 H 36 M 20 20 H 32" stroke="#8A8F99" strokeWidth="1.4" />
          </>
        )}
        {kind === 'sheet' && (
          <>
            <path d="M 6 4 H 38 L 44 10 V 37 H 6 Z" fill="#FDFDFB" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M 11 14 H 38 M 11 20 H 38 M 11 26 H 32" stroke="#D7E2F4" strokeWidth="2" />
            <path d="M 14 1 V 13 C 14 16, 19 16, 19 13 V 5" fill="none" stroke="#8A8F99" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {kind === 'book' && (
          <>
            <rect x="4" y="3" width="42" height="34" rx="3" fill="#1D3BB3" stroke={INK} strokeWidth="2" />
            <rect x="14" y="11" width="22" height="14" rx="1.5" fill="#FDFDFB" />
            <path d="M 17 16 H 33 M 17 20 H 29" stroke="#1D3BB3" strokeWidth="1.4" />
          </>
        )}
      </svg>
      <span>{label}</span>
    </button>
  )
}

/* ---------------------------------------------------------- ruler = progress */
export function Ruler({ total, current, done, onPick, label }: { total: number; current: number; done: boolean[]; onPick?: (i: number) => void; label: string }) {
  const reduce = useReducedMotion()
  const W = 560
  const step = (W - 60) / Math.max(1, total - 1)
  return (
    <div className="ruler-wrap" role="group" aria-label={label}>
      <svg className="obj ruler" viewBox={`0 0 ${W} 46`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect x="1" y="4" width={W - 2} height="38" rx="3" fill="#FFE58A" stroke={INK} strokeWidth="2" />
        {Array.from({ length: (W - 20) / 10 + 1 }).map((_, k) => {
          const x = 10 + k * 10
          const major = (x - 30) % step < 1 && x >= 30
          return <path key={k} d={`M ${x} 4 V ${major ? 16 : k % 5 === 0 ? 12 : 9}`} stroke={INK} strokeWidth={major ? 1.8 : 1} />
        })}
        {Array.from({ length: total }).map((_, i) => {
          const x = 30 + i * step
          return (
            <g key={i}>
              <text x={x} y="33" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="800" fontSize="13" fill={INK}>
                {i + 1}
              </text>
              {done[i] && (
                <motion.path
                  d={`M ${x - 12} 24 L ${x - 6} 31 L ${x + 12} 14`}
                  fill="none"
                  stroke="#D92B21"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35 }}
                />
              )}
              {i === current && !done[i] && <path d={`M ${x - 1} 3 C ${x + 1} 8, ${x - 1} 14, ${x + 1} 20`} stroke="#D92B21" strokeWidth="4" strokeLinecap="round" fill="none" />}
            </g>
          )
        })}
      </svg>
      {onPick && (
        <div className="ruler-hits">
          {Array.from({ length: total }).map((_, i) => (
            <button key={i} aria-label={`${i + 1}`} aria-current={i === current ? 'step' : undefined} onClick={() => onPick(i)} />
          ))}
        </div>
      )}
    </div>
  )
}

/* ----------------------------------------------------------- red-blue eraser */
export function Eraser({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="desk-item eraser" onClick={onClick}>
      <svg className="obj" width="64" height="34" viewBox="0 0 64 34" aria-hidden="true" style={{ rotate: '-8deg' }}>
        <rect x="2" y="5" width="38" height="24" rx="4" fill="#D92B21" stroke={INK} strokeWidth="2" />
        <rect x="36" y="5" width="26" height="24" rx="4" fill="#1D3BB3" stroke={INK} strokeWidth="2" />
        <path d="M 36 5 V 29" stroke={INK} strokeWidth="2" />
      </svg>
      <span>{label}</span>
    </button>
  )
}

/* ------------------------------------------------- teacher's red pen on desk */
export function DeskPen({ lifted }: { lifted: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className="desk-pen"
      aria-hidden="true"
      initial={false}
      animate={lifted ? { y: -26, rotate: -24, scale: 1.08 } : { y: 0, rotate: -32, scale: 1 }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 18 }}
    >
      <svg viewBox="0 0 150 22" width="150" height="22">
        <path d="M 2 11 L 14 7 L 14 15 Z" fill={INK} />
        <path d="M 14 6 L 28 5 L 28 17 L 14 16 Z" fill="#D9DCE3" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="28" y="3" width="112" height="16" rx="5" fill="#D92B21" stroke={INK} strokeWidth="1.8" />
        <rect x="120" y="3" width="20" height="16" rx="4" fill={INK} />
        <path d="M 96 1 H 134 V 6" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </svg>
      <motion.span className="desk-pen-shadow" initial={false} animate={{ opacity: lifted ? 0.12 : 0.28, scaleX: lifted ? 0.8 : 1 }} />
    </motion.div>
  )
}

/* -------------------------------------------------------------- sticky note */
export function StickyNote({ children, rotate = -2, tone = 'yellow' }: { children: ReactNode; rotate?: number; tone?: 'yellow' }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={`sticky ${tone}`}
      role="note"
      initial={reduce ? false : { opacity: 0, y: -10, rotate: rotate - 6 }}
      animate={{ opacity: 1, y: 0, rotate }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
    >
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------ laminate desk grain */
export function DeskGrain() {
  return (
    <svg className="desk-grain" aria-hidden="true">
      <filter id="laminate">
        <feTurbulence type="fractalNoise" baseFrequency="0.004 0.32" numOctaves="2" seed="11" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.28  0 0 0 0.09 0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#laminate)" />
    </svg>
  )
}

export function PaperGrain() {
  return (
    <svg className="paper-grain" aria-hidden="true">
      <filter id="paperfx">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.4  0 0 0 0 0.4  0 0 0 0 0.45  0 0 0 0.05 0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#paperfx)" />
    </svg>
  )
}
