/**
 * In-browser embeddings (multilingual-e5-small, quantized) in a Web Worker.
 * Used for the hot/cold heat map and the offline judge. Everything degrades gracefully:
 * if the model never loads, callers get null and fall back to index distance / keywords.
 */
let worker: Worker | null = null
let ready = false
let failed = false
let seq = 0
const pending = new Map<number, (v: number[][] | null) => void>()
const readyLs = new Set<() => void>()
const progressLs = new Set<(p: number) => void>()
const fileProgress = new Map<string, [number, number]>()
/** 0..1 over all model files */
export const onModelProgress = (l: (p: number) => void) => {
  progressLs.add(l)
  return () => {
    progressLs.delete(l)
  }
}
export const modelFailed = () => failed

export function startModel() {
  if (worker || failed) return
  try {
    worker = new Worker(new URL('../workers/embed.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    failed = true
    return
  }
  worker.onmessage = (e) => {
    const m = e.data
    if (m.type === 'progress') {
      fileProgress.set(m.file, [m.loaded || 0, m.total || 0])
      let a = 0
      let b = 0
      fileProgress.forEach(([l, t]) => {
        a += l
        b += t
      })
      progressLs.forEach((l) => l(b ? a / b : 0))
    } else if (m.type === 'ready') {
      ready = true
      readyLs.forEach((l) => l())
    } else if (m.type === 'result') {
      pending.get(m.id)?.(m.vecs)
      pending.delete(m.id)
    } else if (m.type === 'error') {
      if (m.id != null) {
        pending.get(m.id)?.(null)
        pending.delete(m.id)
      } else failed = true
    }
  }
  worker.onerror = () => {
    failed = true
  }
  worker.postMessage({ type: 'load' })
}

export const modelReady = () => ready
export const onModelReady = (l: () => void) => {
  readyLs.add(l)
  return () => {
    readyLs.delete(l)
  }
}

function embed(texts: string[], timeoutMs = 6000): Promise<number[][] | null> {
  if (!worker || !ready) return Promise.resolve(null)
  const id = ++seq
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      pending.delete(id)
      resolve(null)
    }, timeoutMs)
    pending.set(id, (v) => {
      clearTimeout(t)
      resolve(v)
    })
    worker!.postMessage({ id, type: 'embed', texts })
  })
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)

/** similarity of "query: question + correct answer" to every "passage: sentence", min-max normalised to 0..1 */
export async function heatMap(question: string, correct: string, sentences: string[]): Promise<number[] | null> {
  const v = await embed([`query: ${question} ${correct}`, ...sentences.map((s) => `passage: ${s}`)])
  if (!v) return null
  const sims = v.slice(1).map((s) => dot(v[0], s))
  const lo = Math.min(...sims)
  const hi = Math.max(...sims)
  return sims.map((s) => (hi - lo < 1e-6 ? 0.5 : (s - lo) / (hi - lo)))
}

/** cosine similarity between the child's explanation and the correct reasoning */
export async function explanationSim(explanation: string, reference: string): Promise<number | null> {
  const v = await embed([`query: ${explanation}`, `query: ${reference}`])
  if (!v) return null
  return dot(v[0], v[1])
}

// test hook (used by scripts/calibrate-judge.mjs to measure thresholds on real embeddings)
;(window as unknown as { __ml?: unknown }).__ml = { ready: modelReady, start: startModel, heatMap, explanationSim }
