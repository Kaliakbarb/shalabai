import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { levelStore, mouthStore, talkingStore } from '../lib/audio'

export type Emotion = 'idle' | 'smug' | 'argue' | 'think' | 'oops' | 'happy' | 'wave'

interface Pose {
  browL: string
  browR: string
  mouth: string
  armL: string
  armR: string
  handL: [number, number]
  handR: [number, number]
  lid: number
  pencil: 'ear' | 'left' | 'right'
  pencilRot: number
  pupil?: [number, number]
  sweat?: boolean
}

/* Every path of one kind shares the same command structure so framer-motion can morph between them. */
const ARM_IDLE_L = 'M 48 172 Q 30 192 36 214'
const ARM_IDLE_R = 'M 192 172 Q 210 192 204 214'

const POSES: Record<Emotion, Pose> = {
  idle: {
    browL: 'M 74 98 Q 93 89 111 97',
    browR: 'M 129 97 Q 147 89 166 98',
    mouth: 'M 101 180 C 109 189, 131 189, 139 180 C 131 192, 109 192, 101 180 Z',
    armL: ARM_IDLE_L,
    armR: ARM_IDLE_R,
    handL: [36, 214],
    handR: [204, 214],
    lid: 0,
    pencil: 'ear',
    pencilRot: -64,
  },
  smug: {
    browL: 'M 74 103 Q 93 100 111 102',
    browR: 'M 129 92 Q 149 76 167 86',
    mouth: 'M 104 185 C 116 189, 134 184, 147 173 C 136 192, 115 193, 104 185 Z',
    armL: 'M 50 176 Q 70 222 156 196',
    armR: 'M 190 176 Q 170 226 84 200',
    handL: [156, 196],
    handR: [84, 200],
    lid: 0.36,
    pencil: 'ear',
    pencilRot: -64,
  },
  argue: {
    browL: 'M 74 93 Q 94 95 113 106',
    browR: 'M 127 106 Q 146 95 166 93',
    mouth: 'M 102 182 C 110 177, 130 177, 138 182 C 133 198, 107 198, 102 182 Z',
    armL: 'M 48 168 Q 20 150 -2 140',
    armR: 'M 192 172 Q 222 178 206 198',
    handL: [-2, 140],
    handR: [206, 198],
    lid: 0.12,
    pencil: 'left',
    pencilRot: 168,
  },
  think: {
    browL: 'M 74 90 Q 93 76 111 87',
    browR: 'M 129 87 Q 147 76 166 90',
    mouth: 'M 113 186 C 117 183, 125 183, 129 186 C 125 190, 117 190, 113 186 Z',
    armL: ARM_IDLE_L,
    armR: 'M 192 174 Q 198 212 152 198',
    handL: [36, 214],
    handR: [152, 198],
    lid: 0,
    pencil: 'right',
    pencilRot: 204,
    pupil: [3, -7],
  },
  oops: {
    browL: 'M 74 102 Q 93 94 111 85',
    browR: 'M 129 85 Q 147 94 166 102',
    mouth: 'M 104 189 C 112 180, 128 180, 136 189 C 128 195, 112 195, 104 189 Z',
    armL: ARM_IDLE_L,
    armR: 'M 192 168 Q 236 132 200 98',
    handL: [36, 214],
    handR: [200, 98],
    lid: 0,
    pencil: 'ear',
    pencilRot: -64,
    sweat: true,
  },
  happy: {
    browL: 'M 74 93 Q 93 78 111 90',
    browR: 'M 129 90 Q 147 78 166 93',
    mouth: 'M 96 177 C 106 182, 134 182, 144 177 C 140 205, 100 205, 96 177 Z',
    armL: 'M 48 166 Q 20 140 24 112',
    armR: 'M 192 166 Q 220 140 216 112',
    handL: [24, 112],
    handR: [216, 112],
    lid: 0,
    pencil: 'ear',
    pencilRot: -64,
  },
  wave: {
    browL: 'M 74 94 Q 93 82 111 92',
    browR: 'M 129 92 Q 147 82 166 94',
    mouth: 'M 99 179 C 108 186, 132 186, 141 179 C 136 197, 104 197, 99 179 Z',
    armL: ARM_IDLE_L,
    armR: 'M 192 166 Q 222 140 220 110',
    handL: [36, 214],
    handR: [220, 110],
    lid: 0,
    pencil: 'ear',
    pencilRot: -64,
  },
}

/** Lip-sync visemes: closed · ajar · open · "o" */
const VISEMES = [
  'M 104 183 C 112 186, 128 186, 136 183 C 128 188, 112 188, 104 183 Z',
  'M 104 182 C 112 179, 128 179, 136 182 C 130 191, 110 191, 104 182 Z',
  'M 102 180 C 110 175, 130 175, 138 180 C 134 201, 106 201, 102 180 Z',
  'M 110 181 C 112 171, 128 171, 130 181 C 130 197, 110 197, 110 181 Z',
]

const EYES: [number, number][] = [
  [94, 128],
  [146, 128],
]

const C = {
  body: 'var(--sh-body)',
  shade: 'var(--sh-shade)',
  hat: 'var(--sh-hat)',
  ink: '#14203F',
}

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
        const cy = r.top + r.height * 0.45
        const dx = e.clientX - cx
        const dy = e.clientY - cy
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 300)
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
  // local frame: grip at origin, tip toward +x
  return (
    <g>
      <rect x={-26} y={-3.6} width={36} height={7.2} rx={1.2} fill="#1D3BB3" stroke={C.ink} strokeWidth={1.8} />
      <rect x={-30} y={-3.6} width={5} height={7.2} rx={1.5} fill="#D92B21" stroke={C.ink} strokeWidth={1.8} />
      <path d="M 10 -3.6 L 21 0 L 10 3.6 Z" fill="#FDFDFB" stroke={C.ink} strokeWidth={1.8} strokeLinejoin="round" />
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
}

export default function Shalabai({ emotion, size = 280, className, title = 'Шалабай' }: Props) {
  const reduce = useReducedMotion()
  const svgRef = useRef<SVGSVGElement>(null)
  const pose = POSES[emotion]
  const mouth = useSyncExternalStore(mouthStore.sub, mouthStore.get)
  const talking = useSyncExternalStore(talkingStore.sub, talkingStore.get)
  const level = useSyncExternalStore(levelStore.sub, levelStore.get)
  const blink = useBlink()
  const follow = usePupils(svgRef)
  const pupil = pose.pupil ?? follow

  const mouthD = talking ? VISEMES[mouth] : pose.mouth
  const pencilAt =
    pose.pencil === 'ear'
      ? { x: 182, y: 84, rotate: pose.pencilRot }
      : { x: (pose.pencil === 'left' ? pose.handL : pose.handR)[0], y: (pose.pencil === 'left' ? pose.handL : pose.handR)[1] - 2, rotate: pose.pencilRot }

  const jump = useMemo(
    () => (emotion === 'happy' && !reduce ? { y: [0, -12, 0, -4, 0] } : { y: 0 }),
    [emotion, reduce],
  )
  const shadowJump = useMemo(
    () => (emotion === 'happy' && !reduce ? { scaleX: [1, 0.78, 1, 0.92, 1], opacity: [0.14, 0.08, 0.14, 0.11, 0.14] } : { scaleX: 1, opacity: 0.14 }),
    [emotion, reduce],
  )
  const tr = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 260, damping: 22 }
  const mouthTr = reduce ? { duration: 0 } : talking ? { duration: 0.07 } : { duration: 0.28 }
  const nod = reduce ? 0 : level

  return (
    <svg
      ref={svgRef}
      viewBox="-14 0 268 268"
      width={size}
      className={className}
      role="img"
      aria-label={title}
      style={{ overflow: 'visible', display: 'block' }}
    >
      <defs>
        <clipPath id="sh-body-clip">
          <circle cx={120} cy={150} r={88} />
        </clipPath>
        {EYES.map(([x, y], i) => (
          <clipPath id={`sh-eye-${i}`} key={i}>
            <ellipse cx={x} cy={y} rx={19} ry={22} />
          </clipPath>
        ))}
        <symbol id="km" overflow="visible">
          <KoshkarMuiz />
        </symbol>
      </defs>

      {/* flat shadow on the page */}
      <motion.ellipse
        cx={120}
        cy={252}
        rx={66}
        ry={8}
        fill={C.ink}
        initial={false}
        animate={shadowJump}
        transition={{ duration: 0.62, ease: 'easeOut' }}
        style={{ originX: '50%', originY: '50%', transformBox: 'fill-box' }}
      />

      <motion.g initial={false} animate={jump} transition={{ duration: 0.62, ease: 'easeOut' }}>
        <g
          style={{
            transform: `rotate(${(nod * 2.4).toFixed(2)}deg) translateY(${(nod * 1.6).toFixed(2)}px)`,
            transformOrigin: '120px 238px',
            transition: 'transform 60ms linear',
          }}
        >
          <motion.g
            animate={reduce ? undefined : { scaleY: [1, 1.02, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '50%', originY: '100%', transformBox: 'fill-box' }}
          >
            {/* body: shade crescent bottom-right, light from top-left */}
            <circle cx={120} cy={150} r={88} fill={C.shade} />
            <g clipPath="url(#sh-body-clip)">
              <circle cx={110} cy={140} r={86} fill={C.body} />
              <ellipse cx={80} cy={92} rx={24} ry={11} fill="#fff" opacity={0.5} transform="rotate(-36 80 92)" />
            </g>
            <circle cx={120} cy={150} r={88} fill="none" stroke={C.ink} strokeWidth={3} />

            {/* cheeks */}
            <ellipse cx={70} cy={162} rx={14} ry={8} fill="#D92B21" opacity={0.2} />
            <ellipse cx={170} cy={162} rx={14} ry={8} fill="#D92B21" opacity={0.2} />

            {/* eyes */}
            {EYES.map(([x, y], i) => (
              <motion.g
                key={i}
                initial={false}
                animate={{ scaleY: blink ? 0.08 : 1 }}
                transition={{ duration: 0.06 }}
                style={{ originX: `${x}px`, originY: `${y}px` }}
              >
                <ellipse cx={x} cy={y} rx={19} ry={22} fill="#fff" />
                <motion.g initial={false} animate={{ x: pupil[0], y: pupil[1] }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
                  <circle cx={x} cy={y + 2} r={9.5} fill={C.ink} />
                  <circle cx={x - 3.6} cy={y - 2.4} r={3.6} fill="#fff" />
                  <circle cx={x + 3.4} cy={y + 5.4} r={1.6} fill="#fff" />
                </motion.g>
                <g clipPath={`url(#sh-eye-${i})`}>
                  <motion.rect
                    x={x - 22}
                    y={y - 24}
                    width={44}
                    fill={C.body}
                    initial={false}
                    animate={{ height: pose.lid * 46 }}
                    transition={{ duration: reduce ? 0 : 0.25 }}
                  />
                  <motion.line
                    x1={x - 22}
                    x2={x + 22}
                    stroke={C.ink}
                    strokeWidth={3}
                    initial={false}
                    animate={{ y1: y - 24 + pose.lid * 46, y2: y - 24 + pose.lid * 46, opacity: pose.lid > 0.05 ? 1 : 0 }}
                    transition={{ duration: reduce ? 0 : 0.25 }}
                  />
                </g>
                <ellipse cx={x} cy={y} rx={19} ry={22} fill="none" stroke={C.ink} strokeWidth={3} />
              </motion.g>
            ))}

            {/* brows: the main emotion instrument */}
            <motion.path initial={false} animate={{ d: pose.browL }} transition={tr} fill="none" stroke={C.ink} strokeWidth={8} strokeLinecap="round" />
            <motion.path initial={false} animate={{ d: pose.browR }} transition={tr} fill="none" stroke={C.ink} strokeWidth={8} strokeLinecap="round" />

            {/* mouth */}
            <motion.path
              initial={false}
              animate={{ d: mouthD }}
              transition={mouthTr}
              fill={C.ink}
              stroke={C.ink}
              strokeWidth={3.5}
              strokeLinejoin="round"
            />

            {/* pencil (behind the ear, or in a hand) */}
            <motion.g initial={false} animate={pencilAt} transition={tr}>
              <Pencil />
            </motion.g>

            {/* taqiya with koshkar muiz */}
            <motion.g
              animate={reduce ? undefined : { rotate: [-1.4, 1.4] }}
              transition={{ duration: 4.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
              style={{ originX: '50%', originY: '100%', transformBox: 'fill-box' }}
            >
              <path d="M 52 96 C 50 28, 190 28, 188 96 C 150 82, 90 82, 52 96 Z" fill={C.hat} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
              <path d="M 57 88 C 92 74, 148 74, 183 88" fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.85} />
              {[
                [74, 76, -16],
                [97, 70.5, -7],
                [120, 68.5, 0],
                [143, 70.5, 7],
                [166, 76, 16],
              ].map(([x, y, r], i) => (
                <use key={i} href="#km" transform={`translate(${x} ${y}) rotate(${r}) scale(0.95)`} />
              ))}
              <use href="#km" transform="translate(120 52) scale(1.25)" />
            </motion.g>

            {/* sweat drop */}
            <motion.path
              d="M 0 -10 C 4 -4, 7 0, 7 4 A 7 7 0 1 1 -7 4 C -7 0, -4 -4, 0 -10 Z"
              fill="#D7E2F4"
              stroke="#1D3BB3"
              strokeWidth={1.6}
              initial={false}
              animate={{ opacity: pose.sweat ? 1 : 0, x: 176, y: pose.sweat ? 112 : 104 }}
              transition={{ duration: 0.35 }}
            />
          </motion.g>

          {/* arms (in front of the body) */}
          {(['L', 'R'] as const).map((s) => {
            const d = s === 'L' ? pose.armL : pose.armR
            const [hx, hy] = s === 'L' ? pose.handL : pose.handR
            const waving = emotion === 'wave' && s === 'R' && !reduce
            return (
              <motion.g
                key={s}
                animate={waving ? { rotate: [-7, 9] } : { rotate: 0 }}
                transition={waving ? { duration: 0.42, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' } : { duration: 0.2 }}
                style={{ originX: s === 'L' ? '48px' : '192px', originY: '170px' }}
              >
                <motion.path initial={false} animate={{ d }} transition={tr} fill="none" stroke={C.ink} strokeWidth={17} strokeLinecap="round" />
                <motion.path initial={false} animate={{ d }} transition={tr} fill="none" stroke={C.shade} strokeWidth={11} strokeLinecap="round" />
                <motion.circle initial={false} animate={{ cx: hx, cy: hy }} transition={tr} r={10} fill={C.body} stroke={C.ink} strokeWidth={3} />
              </motion.g>
            )
          })}
        </g>
      </motion.g>
    </svg>
  )
}
