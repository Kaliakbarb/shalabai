import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { levelStore, mouthStore, talkingStore } from '../lib/audio'
import { POSES, VISEMES, armEnd, type Emotion } from './shalabaiPoses'

export type { Emotion }

const INK = '#14203F'
const C = {
  body: 'var(--sh-body)',
  shade: 'var(--sh-shade)',
  hat: 'var(--sh-hat)',
  shirt: '#FDFDFB',
  vest: '#1B2A6B',
}
const EYES: [number, number][] = [
  [130, 128],
  [190, 128],
]

function useBlink() {
  const [closed, setClosed] = useState(false)
  useEffect(() => {
    let t: number
    const loop = () => {
      t = window.setTimeout(() => {
        setClosed(true)
        window.setTimeout(() => setClosed(false), 130)
        loop()
      }, 3000 + Math.random() * 3000)
    }
    loop()
    return () => clearTimeout(t)
  }, [])
  return closed
}

function usePupils(ref: React.RefObject<SVGSVGElement | null>) {
  const [p, setP] = useState<[number, number]>([0, 0])
  useEffect(() => {
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const cx = r.left + r.width * 0.5
        const cy = r.top + r.height * 0.37
        const dx = e.clientX - cx
        const dy = e.clientY - cy
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 320)
        setP([(dx / d) * 5.5 * k, (dy / d) * 4.5 * k])
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref])
  return p
}

function Pencil() {
  return (
    <g>
      <rect x={-26} y={-3.8} width={36} height={7.6} rx={1.2} fill="#1D3BB3" stroke={INK} strokeWidth={1.8} />
      <rect x={-30} y={-3.8} width={5} height={7.6} rx={1.5} fill="#D92B21" stroke={INK} strokeWidth={1.8} />
      <path d="M 10 -3.8 L 21 0 L 10 3.8 Z" fill="#FDFDFB" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M 17.5 -1.2 L 21 0 L 17.5 1.2 Z" fill="#8A8F99" />
    </g>
  )
}

export function KoshkarMuiz({ stroke = '#fff', width = 1.5 }: { stroke?: string; width?: number }) {
  return (
    <path
      d="M 0 6 L 0 1 C 0 -5, -8 -7, -9 -2 C -10 2, -5 3, -5 0 M 0 1 C 0 -5, 8 -7, 9 -2 C 10 2, 5 3, 5 0"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

interface Props {
  emotion: Emotion
  size?: number | string
  className?: string
  title?: string
  /** draw the desk edge the hands rest on */
  desk?: boolean
}

export default function Shalabai({ emotion, size = 300, className, title = 'Шалабай', desk = true }: Props) {
  const reduce = useReducedMotion()
  const svgRef = useRef<SVGSVGElement>(null)
  const pose = POSES[emotion]
  const mouth = useSyncExternalStore(mouthStore.sub, mouthStore.get)
  const talking = useSyncExternalStore(talkingStore.sub, talkingStore.get)
  const level = useSyncExternalStore(levelStore.sub, levelStore.get)
  const blink = useBlink()
  const follow = usePupils(svgRef)
  const pupil = pose.pupil ?? follow
  const uid = useMemo(() => Math.random().toString(36).slice(2, 7), [])

  const mouthD = talking ? VISEMES[mouth] : pose.mouth
  const handL = armEnd(pose.armL)
  const handR = armEnd(pose.armR)
  const pencilAt =
    pose.pencil === 'ear'
      ? { x: 236, y: 78, rotate: pose.pencilRot }
      : pose.pencil === 'left'
        ? { x: handL[0], y: handL[1] - 2, rotate: pose.pencilRot }
        : { x: handR[0], y: handR[1] - 2, rotate: pose.pencilRot }

  const jump = useMemo(() => (emotion === 'happy' && !reduce ? { y: [0, -12, 0, -4, 0] } : { y: 0 }), [emotion, reduce])
  const tr = reduce ? { duration: 0 } : { duration: 0.3, ease: [0.4, 0, 0.2, 1] as const }
  const mouthTr = reduce ? { duration: 0 } : talking ? { duration: 0.07 } : { duration: 0.28 }
  const nod = reduce ? 0 : level

  const arm = (d: string, [hx, hy]: [number, number], key: string, waving = false) => (
    <motion.g
      key={key}
      animate={waving && !reduce ? { rotate: [-7, 9] } : { rotate: 0 }}
      transition={waving ? { duration: 0.42, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' } : { duration: 0.2 }}
      style={{ originX: '234px', originY: '236px' }}
    >
      <motion.path initial={false} animate={{ d }} transition={tr} fill="none" stroke={INK} strokeWidth={22} strokeLinecap="round" />
      <motion.path initial={false} animate={{ d }} transition={tr} fill="none" stroke={C.shirt} strokeWidth={16} strokeLinecap="round" />
      <motion.circle initial={false} animate={{ cx: hx, cy: hy }} transition={tr} r={12} fill={C.body} stroke={INK} strokeWidth={3} />
    </motion.g>
  )

  return (
    <svg ref={svgRef} viewBox="-30 0 350 350" width={size} className={className} role="img" aria-label={title} style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <clipPath id={`hc-${uid}`}>
          <circle cx={160} cy={128} r={80} />
        </clipPath>
        {EYES.map(([x, y], i) => (
          <clipPath id={`ec-${uid}-${i}`} key={i}>
            <ellipse cx={x} cy={y} rx={20} ry={24} />
          </clipPath>
        ))}
        <symbol id={`km-${uid}`} overflow="visible">
          <KoshkarMuiz />
        </symbol>
      </defs>

      <motion.g initial={false} animate={jump} transition={{ duration: 0.62, ease: 'easeOut' }}>
        {/* arm behind the head (oops) */}
        {pose.behindR && arm(pose.armR, handR, 'armR-behind')}

        {/* torso: white shirt, navy school vest with a round badge; shoulders breathe */}
        <motion.g
          animate={reduce ? undefined : { scaleY: [1, 1.018, 1] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '160px', originY: '346px' }}
        >
          <path d="M 64 350 C 62 262, 96 214, 160 212 C 224 214, 258 262, 256 350 Z" fill={C.shirt} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M 86 350 C 88 272, 104 238, 128 222 L 160 272 L 192 222 C 216 238, 232 272, 234 350 Z" fill={C.vest} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <circle cx={160} cy={292} r={3.4} fill="#FDFDFB" opacity={0.85} />
          <circle cx={160} cy={312} r={3.4} fill="#FDFDFB" opacity={0.85} />
          <circle cx={205} cy={270} r={8} fill="#FFC93C" stroke="#D92B21" strokeWidth={2.6} />
          <path d="M 124 208 L 160 236 L 141 250 L 116 218 Z" fill={C.shirt} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M 196 208 L 160 236 L 179 250 L 204 218 Z" fill={C.shirt} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
        </motion.g>

        {/* head (nods with the voice) */}
        <motion.g animate={reduce ? undefined : { y: [0, -1.6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
          <g style={{ transform: `rotate(${(nod * 2.4).toFixed(2)}deg)`, transformOrigin: '160px 206px', transition: 'transform 60ms linear' }}>
            <circle cx={160} cy={128} r={80} fill={C.shade} />
            <g clipPath={`url(#hc-${uid})`}>
              <circle cx={150} cy={119} r={78} fill={C.body} />
              <ellipse cx={118} cy={76} rx={22} ry={10} fill="#fff" opacity={0.5} transform="rotate(-34 118 76)" />
            </g>
            <circle cx={160} cy={128} r={80} fill="none" stroke={INK} strokeWidth={3} />

            <ellipse cx={104} cy={160} rx={14} ry={8} fill="#D92B21" opacity={0.2} />
            <ellipse cx={216} cy={160} rx={14} ry={8} fill="#D92B21" opacity={0.2} />

            {EYES.map(([x, y], i) => (
              <motion.g key={i} initial={false} animate={{ scaleY: blink ? 0.08 : 1 }} transition={{ duration: 0.06 }} style={{ originX: `${x}px`, originY: `${y}px` }}>
                <ellipse cx={x} cy={y} rx={20} ry={24} fill="#fff" />
                <motion.g initial={false} animate={{ x: pupil[0], y: pupil[1] }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
                  <circle cx={x} cy={y + 2} r={10} fill={INK} />
                  <circle cx={x - 3.8} cy={y - 2.6} r={3.8} fill="#fff" />
                  <circle cx={x + 3.6} cy={y + 5.6} r={1.7} fill="#fff" />
                </motion.g>
                <g clipPath={`url(#ec-${uid}-${i})`}>
                  <motion.rect x={x - 23} y={y - 26} width={46} fill={C.body} initial={false} animate={{ height: pose.lid * 50 }} transition={tr} />
                  <motion.line
                    x1={x - 23}
                    x2={x + 23}
                    stroke={INK}
                    strokeWidth={3}
                    initial={false}
                    animate={{ y1: y - 26 + pose.lid * 50, y2: y - 26 + pose.lid * 50, opacity: pose.lid > 0.05 ? 1 : 0 }}
                    transition={tr}
                  />
                </g>
                <ellipse cx={x} cy={y} rx={20} ry={24} fill="none" stroke={INK} strokeWidth={3} />
              </motion.g>
            ))}

            <motion.path initial={false} animate={{ d: pose.browL }} transition={tr} fill="none" stroke={INK} strokeWidth={8.5} strokeLinecap="round" />
            <motion.path initial={false} animate={{ d: pose.browR }} transition={tr} fill="none" stroke={INK} strokeWidth={8.5} strokeLinecap="round" />
            <motion.path initial={false} animate={{ d: mouthD }} transition={mouthTr} fill={INK} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />

            {/* taqiya with koshkar muiz; sways a little */}
            <motion.g
              animate={reduce ? undefined : { rotate: [-1.3, 1.3] }}
              transition={{ duration: 4.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
              style={{ originX: '160px', originY: '110px' }}
            >
              <g transform="translate(0 -18)">
              {pose.pencil === 'ear' && (
                <motion.g initial={false} animate={pencilAt} transition={tr}>
                  <Pencil />
                </motion.g>
              )}
              <path d="M 82 112 C 80 10, 240 10, 238 112 C 200 94, 120 94, 82 112 Z" fill={C.hat} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
              <path d="M 87 103 C 125 87, 195 87, 233 103" fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.85} />
              {[
                [106, 89, -15],
                [133, 83, -6],
                [160, 81, 0],
                [187, 83, 6],
                [214, 89, 15],
              ].map(([x, y, r], i) => (
                <use key={i} href={`#km-${uid}`} transform={`translate(${x} ${y}) rotate(${r}) scale(1.05)`} />
              ))}
              <use href={`#km-${uid}`} transform="translate(160 54) scale(1.4)" />
              </g>
            </motion.g>

            <motion.path
              d="M 0 -10 C 4 -4, 7 0, 7 4 A 7 7 0 1 1 -7 4 C -7 0, -4 -4, 0 -10 Z"
              fill="#D7E2F4"
              stroke="#1D3BB3"
              strokeWidth={1.6}
              initial={false}
              animate={{ opacity: pose.sweat ? 1 : 0, x: 252, y: pose.sweat ? 130 : 120 }}
              transition={{ duration: 0.35 }}
            />
          </g>
        </motion.g>

        {pose.pencil !== 'ear' && (
          <motion.g initial={false} animate={pencilAt} transition={tr}>
            <Pencil />
          </motion.g>
        )}
      </motion.g>

      {desk && (
        <g className="desk-band">
          <rect x={-220} y={318} width={760} height={32} fill="var(--desk-edge)" />
          <path d="M -220 318.5 H 540" stroke="var(--desk-line)" strokeWidth={2} />
        </g>
      )}

      <motion.g initial={false} animate={jump} transition={{ duration: 0.62, ease: 'easeOut' }}>
        {arm(pose.armL, handL, 'armL')}
        {!pose.behindR && arm(pose.armR, handR, 'armR', emotion === 'wave')}
      </motion.g>
    </svg>
  )
}
