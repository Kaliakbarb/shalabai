/**
 * Shalabai at the desk: pose data (pure, testable).
 * Frame: viewBox "-30 0 350 350". Head centre (160,128) r=80, face = head below the taqiya rim (y > 92).
 * Desk edge band y 318..346 hides the lower torso; resting hands lie on it.
 * Every path of one kind keeps the same command structure so framer-motion can morph between them.
 */
export type Emotion = 'idle' | 'smug' | 'argue' | 'think' | 'oops' | 'happy' | 'wave'

export interface Pose {
  browL: string
  browR: string
  mouth: string
  /** arm = quadratic bezier "M sx sy Q cx cy ex ey" from the shoulder; hand sits at the end point */
  armL: string
  armR: string
  /** arm drawn behind the head (scratching the back of the head) */
  behindR?: boolean
  lid: number
  pencil: 'ear' | 'left' | 'right'
  pencilRot: number
  pupil?: [number, number]
  sweat?: boolean
}

export const HEAD = { cx: 160, cy: 128, r: 80, faceTop: 92 }
export const SHOULDER_L: [number, number] = [86, 236]
export const SHOULDER_R: [number, number] = [234, 236]

const ARM_REST_L = 'M 86 236 Q 62 300 122 322'
const ARM_REST_R = 'M 234 236 Q 258 300 198 322'

export const POSES: Record<Emotion, Pose> = {
  idle: {
    browL: 'M 108 100 Q 130 90 150 99',
    browR: 'M 170 99 Q 190 90 212 100',
    mouth: 'M 141 168 C 149 177, 171 177, 179 168 C 171 180, 149 180, 141 168 Z',
    armL: ARM_REST_L,
    armR: ARM_REST_R,
    lid: 0,
    pencil: 'ear',
    pencilRot: -62,
  },
  smug: {
    browL: 'M 108 104 Q 130 101 150 103',
    browR: 'M 170 94 Q 192 76 212 87',
    mouth: 'M 144 173 C 156 177, 174 172, 187 161 C 176 180, 155 181, 144 173 Z',
    // arms crossed on the chest, well below the chin (chin at y=208)
    armL: 'M 86 238 Q 100 292 214 270',
    armR: 'M 234 238 Q 220 298 106 278',
    lid: 0.36,
    pencil: 'ear',
    pencilRot: -62,
  },
  argue: {
    browL: 'M 108 94 Q 130 96 152 107',
    browR: 'M 168 107 Q 190 96 212 94',
    mouth: 'M 142 170 C 150 165, 170 165, 178 170 C 173 186, 147 186, 142 170 Z',
    // pokes towards the notebook (to the left) with the pencil
    armL: 'M 86 236 Q 44 238 2 214',
    armR: ARM_REST_R,
    lid: 0.12,
    pencil: 'left',
    pencilRot: 196,
  },
  think: {
    browL: 'M 108 91 Q 130 77 150 88',
    browR: 'M 170 88 Q 190 77 212 91',
    mouth: 'M 153 174 C 157 171, 165 171, 169 174 C 165 178, 157 178, 153 174 Z',
    armL: ARM_REST_L,
    // pencil at the cheek: the hand stays outside the face, only the pencil tip reaches the cheek
    armR: 'M 234 238 Q 286 232 262 176',
    lid: 0,
    pencil: 'right',
    pencilRot: 206,
    pupil: [3, -7],
  },
  oops: {
    browL: 'M 108 104 Q 130 96 150 86',
    browR: 'M 170 86 Q 190 96 212 104',
    mouth: 'M 144 177 C 152 168, 168 168, 176 177 C 168 183, 152 183, 144 177 Z',
    armL: ARM_REST_L,
    // scratches the back of the head: drawn behind the head
    armR: 'M 234 236 Q 292 168 236 88',
    behindR: true,
    lid: 0,
    pencil: 'ear',
    pencilRot: -62,
    sweat: true,
  },
  happy: {
    browL: 'M 108 94 Q 130 79 150 91',
    browR: 'M 170 91 Q 190 79 212 94',
    mouth: 'M 136 165 C 146 170, 174 170, 184 165 C 180 193, 140 193, 136 165 Z',
    armL: 'M 86 234 Q 42 200 36 138',
    armR: 'M 234 234 Q 278 200 284 138',
    lid: 0,
    pencil: 'ear',
    pencilRot: -62,
  },
  wave: {
    browL: 'M 108 95 Q 130 83 150 93',
    browR: 'M 170 93 Q 190 83 212 95',
    mouth: 'M 139 167 C 148 174, 172 174, 181 167 C 176 185, 144 185, 139 167 Z',
    armL: ARM_REST_L,
    armR: 'M 234 234 Q 278 200 284 138',
    lid: 0,
    pencil: 'ear',
    pencilRot: -62,
  },
}

/** Lip-sync visemes: closed · ajar · open · "o" */
export const VISEMES = [
  'M 144 171 C 152 174, 168 174, 176 171 C 168 176, 152 176, 144 171 Z',
  'M 144 170 C 152 167, 168 167, 176 170 C 170 179, 150 179, 144 170 Z',
  'M 142 168 C 150 163, 170 163, 178 168 C 174 189, 146 189, 142 168 Z',
  'M 150 169 C 152 159, 168 159, 170 169 C 170 185, 150 185, 150 169 Z',
]

export const ARM_W = 22 // sleeve outline width
export const HAND_R = 12

export function armEnd(d: string): [number, number] {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number)
  return [n[4], n[5]]
}

/** sample points along an arm (quadratic bezier) */
export function armPoints(d: string, steps = 40): [number, number][] {
  const [sx, sy, cx, cy, ex, ey] = d.match(/-?\d+(\.\d+)?/g)!.map(Number)
  const pts: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = (1 - t) * (1 - t)
    const b = 2 * (1 - t) * t
    const c = t * t
    pts.push([a * sx + b * cx + c * ex, a * sy + b * cy + c * ey])
  }
  return pts
}

/** does an arm (sleeve thickness + hand) touch the face region? */
export function armTouchesFace(d: string): boolean {
  const pad = ARM_W / 2
  const inFace = (x: number, y: number, r: number) => {
    if (y + r < HEAD.faceTop) return false
    return Math.hypot(x - HEAD.cx, y - HEAD.cy) < HEAD.r + r
  }
  if (armPoints(d).some(([x, y]) => inFace(x, y, pad))) return true
  const [hx, hy] = armEnd(d)
  return inFace(hx, hy, HAND_R)
}
