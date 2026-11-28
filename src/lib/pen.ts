/**
 * The teacher's red pen. Everything is imperative and measured from the live DOM so the
 * stroke lands exactly on the text whatever the viewport is.
 *  - the nib really leads the line: the pen element is moved to the stroke's current point every frame
 *  - strokes ease in (slight acceleration) and settle at the end
 */
const SVGNS = 'http://www.w3.org/2000/svg'
export const RED = 'var(--red)'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** cubic-bezier(0.5, 0, 0.3, 1) — a hand that speeds up and then lands */
function ease(t: number) {
  const x1 = 0.5,
    y1 = 0,
    x2 = 0.3,
    y2 = 1
  let lo = 0,
    hi = 1,
    u = t
  for (let i = 0; i < 18; i++) {
    u = (lo + hi) / 2
    const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u
    if (x < t) lo = u
    else hi = u
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u
}

const frame = (fn: (t: number) => void, ms: number) =>
  new Promise<void>((resolve) => {
    if (ms <= 0) {
      fn(1)
      return resolve()
    }
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      fn(t)
      if (t < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })

export const wait = (ms: number) => new Promise((r) => setTimeout(r, reducedMotion() ? 0 : ms))

export interface PenStage {
  /** positioned container (position: relative) — overlay + pen live inside it */
  root: HTMLElement
  svg: SVGSVGElement
  pen: HTMLElement
}

export function makeStage(root: HTMLElement): PenStage {
  let svg = root.querySelector<SVGSVGElement>(':scope > svg.ink-overlay')
  if (!svg) {
    svg = document.createElementNS(SVGNS, 'svg') as SVGSVGElement
    svg.classList.add('ink-overlay')
    svg.setAttribute('aria-hidden', 'true')
    root.appendChild(svg)
  }
  let pen = root.querySelector<HTMLElement>(':scope > .red-pen')
  if (!pen) {
    pen = document.createElement('div')
    pen.className = 'red-pen'
    pen.setAttribute('aria-hidden', 'true')
    pen.innerHTML = PEN_SVG
    root.appendChild(pen)
  }
  return { root, svg, pen }
}

export const PEN_SVG = `<svg viewBox="0 0 60 60" width="60" height="60"><g transform="rotate(-38 30 30)">
<path d="M28 52 L32 52 L30 58 Z" fill="#14203F"/>
<path d="M27 44 L33 44 L32 52 L28 52 Z" fill="#D9DCE3" stroke="#14203F" stroke-width="1.4"/>
<rect x="26" y="8" width="8" height="37" rx="2" fill="#D92B21" stroke="#14203F" stroke-width="1.4"/>
<rect x="26" y="8" width="8" height="7" rx="1.5" fill="#14203F"/>
<path d="M33 12 L37 12 L37 28 L34 30" fill="none" stroke="#14203F" stroke-width="1.4" stroke-linecap="round"/>
</g></svg>`

/** pen nib sits at the bottom-left of its 60×60 box (after rotation): offsets measured from PEN_SVG */
const NIB = { x: 12.6, y: 52.4 }

function rel(stage: PenStage, r: DOMRect) {
  const b = stage.root.getBoundingClientRect()
  return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }
}

function placePen(stage: PenStage, x: number, y: number, lift = 0) {
  stage.pen.style.transform = `translate(${x - NIB.x}px, ${y - NIB.y - lift}px)`
}

let penPos = { x: -80, y: -80 }

export function showPen(stage: PenStage, on: boolean) {
  stage.pen.classList.toggle('on', on)
}

/** move with the pen lifted */
export async function penMove(stage: PenStage, x: number, y: number, ms = 260) {
  const from = { ...penPos }
  if (from.x < -40) {
    // first appearance: come in from the right edge of the page
    const b = stage.root.getBoundingClientRect()
    from.x = b.width + 30
    from.y = y + 60
  }
  if (reducedMotion()) ms = 0
  await frame((t) => {
    const e = ease(t)
    placePen(stage, from.x + (x - from.x) * e, from.y + (y - from.y) * e, Math.sin(Math.PI * t) * 14 + 4 * (1 - t))
  }, ms)
  penPos = { x, y }
}

/** draw an SVG path (in stage coordinates) while the nib follows it */
export async function penStroke(stage: PenStage, d: string, ms: number, opts: { width?: number; follow?: boolean; moveMs?: number } = {}) {
  const p = document.createElementNS(SVGNS, 'path')
  p.setAttribute('d', d)
  p.setAttribute('fill', 'none')
  p.setAttribute('stroke', RED)
  p.setAttribute('stroke-width', String(opts.width ?? 3))
  p.setAttribute('stroke-linecap', 'round')
  p.setAttribute('stroke-linejoin', 'round')
  stage.svg.appendChild(p)
  const len = p.getTotalLength()
  p.style.strokeDasharray = `${len} ${len + 2}`
  p.style.strokeDashoffset = `${len}`
  const follow = opts.follow !== false
  if (follow) {
    const s = p.getPointAtLength(0)
    await penMove(stage, s.x, s.y, opts.moveMs ?? 260)
  }
  if (reducedMotion()) ms = 0
  await frame((t) => {
    const e = ease(t)
    p.style.strokeDashoffset = `${len * (1 - e)}`
    if (follow) {
      const q = p.getPointAtLength(len * e)
      placePen(stage, q.x, q.y)
      penPos = { x: q.x, y: q.y }
    }
  }, ms)
  p.style.strokeDasharray = 'none'
  return p
}

/** client rects of each rendered line of an element's text */
export function lineRects(el: HTMLElement): DOMRect[] {
  const range = document.createRange()
  range.selectNodeContents(el)
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 2)
  const lines: DOMRect[] = []
  for (const r of rects) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.top - r.top) < r.height * 0.5) {
      const left = Math.min(last.left, r.left)
      const right = Math.max(last.right, r.right)
      lines[lines.length - 1] = new DOMRect(left, Math.min(last.top, r.top), right - left, Math.max(last.height, r.height))
    } else lines.push(r)
  }
  return lines
}

/** strike every line of an element with a slightly wavy, slanted line */
export async function strikeThrough(stage: PenStage, el: HTMLElement, base = 220, perPx = 0.9, moveMs = 260) {
  const rs = lineRects(el).map((lr) => rel(stage, lr))
  for (const r of rs) {
    const y = r.y + r.h * 0.55
    const x0 = r.x - 6
    const x1 = r.x + r.w + 6
    const d = `M ${x0} ${y + 3} Q ${(x0 + x1) / 2} ${y - 4} ${x1} ${y - 3}`
    await penStroke(stage, d, base + r.w * perPx, { width: 3.2, moveMs })
  }
}

/** reveal handwriting left→right, line by line, with the nib scribbling along the baseline */
export async function writeText(stage: PenStage, el: HTMLElement, msPerChar = 62, moveMs = 300) {
  el.style.visibility = 'visible'
  const lines = lineRects(el)
  const box = el.getBoundingClientRect()
  const relLines = lines.map((l) => rel(stage, l))
  const W = box.width
  const total = (el.textContent || '').length || 1
  const totalW = lines.reduce((s, l) => s + l.width, 0) || 1
  const clipFor = (i: number, x: number) => {
    const l = lines[i]
    const top = l.top - box.top - 4
    const bot = l.bottom - box.top + 6
    return `polygon(-10px -10px, ${W + 10}px -10px, ${W + 10}px ${top}px, ${x}px ${top}px, ${x}px ${bot}px, -10px ${bot}px)`
  }
  if (reducedMotion()) {
    el.style.clipPath = 'none'
    return
  }
  el.style.clipPath = clipFor(0, lines[0] ? lines[0].left - box.left : 0)
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    const r = relLines[i]
    const base = r.y + r.h * 0.82
    await penMove(stage, r.x, base, i === 0 ? moveMs : moveMs * 0.66)
    const ms = (l.width / totalW) * total * msPerChar
    await frame((t) => {
      const e = t // handwriting runs at an even pace, the wobble is the "writing"
      const x = l.left - box.left + l.width * e
      el.style.clipPath = clipFor(i, x + 2)
      const wob = Math.sin(t * total * 1.9) * 4 - Math.abs(Math.sin(t * total * 0.95)) * 5
      placePen(stage, r.x + r.w * e, base + wob)
      penPos = { x: r.x + r.w * e, y: base }
    }, ms)
  }
  el.style.clipPath = 'none'
}

/** hand-drawn, slightly open ellipse around a rect (returns path d in stage coords) */
export function roughEllipse(stage: PenStage, target: DOMRect, padX = 12, padY = 7) {
  const r = rel(stage, target)
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  const rx = r.w / 2 + padX
  const ry = r.h / 2 + padY
  const pts: string[] = []
  const start = -Math.PI * 0.92
  const end = start + Math.PI * 2 + 0.5
  const seed = Math.random() * 6
  for (let i = 0; i <= 48; i++) {
    const a = start + ((end - start) * i) / 48
    const k = 1 + 0.035 * Math.sin(a * 2 + seed) + (i / 48) * 0.05
    const x = cx + Math.cos(a) * rx * k
    const y = cy + Math.sin(a) * ry * k - (i / 48) * 4
    pts.push(`${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return pts.join(' ')
}

/** draw a glyph path (given in a 0..60 box) scaled into a target rect */
export function glyphIn(stage: PenStage, target: DOMRect, d: string, scale = 1, dx = 0, dy = 0) {
  const r = rel(stage, target)
  const s = (Math.min(r.w, r.h) / 60) * scale
  const ox = r.x + r.w / 2 - 30 * s + dx
  const oy = r.y + r.h / 2 - 30 * s + dy
  return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${(ox + Number(a) * s).toFixed(1)} ${(oy + Number(b) * s).toFixed(1)}`)
}

/* handwritten grade glyphs, 0..60 box */
export const GLYPH_2 = 'M 14 20 C 16 8, 40 4, 42 18 C 44 30, 26 38, 14 52 L 46 50'
export const GLYPH_5_BODY = 'M 22 8 L 17 30 C 26 24, 44 26, 43 40 C 42 54, 22 58, 12 49'
export const GLYPH_5_FLAG = 'M 21 9 L 46 6'
export const GLYPH_SLASH = 'M 10 50 L 50 10'

export function clearInk(stage: PenStage) {
  stage.svg.innerHTML = ''
  penPos = { x: -80, y: -80 }
  showPen(stage, false)
}

export function stageRect(stage: PenStage, el: Element) {
  return rel(stage, el.getBoundingClientRect())
}
