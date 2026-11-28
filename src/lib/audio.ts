import type { Lang } from '../content/tasks'

/* ---------------------------------------------------------------- tiny store */
type Listener = () => void
function store<T>(initial: T) {
  let v = initial
  const ls = new Set<Listener>()
  return {
    get: () => v,
    set: (n: T) => {
      if (n === v) return
      v = n
      ls.forEach((l) => l())
    },
    sub: (l: Listener) => {
      ls.add(l)
      return () => ls.delete(l)
    },
  }
}

/** 0 closed · 1 ajar · 2 open · 3 "o" */
export const mouthStore = store<number>(0)
export const talkingStore = store<boolean>(false)
/** loudness 0..1, smoothed — drives the head nod */
export const levelStore = store<number>(0)
export const mutedStore = store<boolean>(readMuted())
talkingStore.sub(() => document.documentElement.toggleAttribute('data-talking', talkingStore.get()))

function readMuted() {
  try {
    return localStorage.getItem('shalabai.muted') === '1'
  } catch {
    return false
  }
}
export function setMuted(m: boolean) {
  mutedStore.set(m)
  try {
    localStorage.setItem('shalabai.muted', m ? '1' : '0')
  } catch {
    /* ignore */
  }
  if (m) stopSpeech()
}

/* ------------------------------------------------------------- audio graph */
let ctx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let current: { src: AudioBufferSourceNode; resolve: () => void } | null = null
let timerMouth: number | null = null
let meter: number | null = null

export const getAudio = () => ({ ctx, muted: mutedStore.get() })

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0.5
    analyser.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

let manifest: Record<string, string[]> | null = null
const manifestReady: Promise<void> = fetch('/audio/manifest.json')
  .then((r) => r.json())
  .then((m) => {
    manifest = m
  })
  .catch(() => {
    manifest = { ru: [], kk: [] }
  })

const bufferCache = new Map<string, Promise<AudioBuffer | null>>()

async function loadBuffer(url: string, init?: RequestInit): Promise<AudioBuffer | null> {
  const key = url + (init?.body ? '#' + String(init.body) : '')
  let p = bufferCache.get(key)
  if (!p) {
    p = (async () => {
      try {
        const r = await fetch(url, init)
        if (!r.ok) return null
        const ab = await r.arrayBuffer()
        if (!ctx) return null
        return await ctx.decodeAudioData(ab)
      } catch {
        return null
      }
    })()
    bufferCache.set(key, p)
    p.then((b) => {
      if (!b) bufferCache.delete(key)
    })
  }
  return p
}

/** optional playback log (used by scripts/demo to rebuild the soundtrack of a screen recording) */
const audioLog = () => (window as unknown as { __audioLog?: { src?: string; stop?: boolean; t: number }[] }).__audioLog

export function stopSpeech() {
  audioLog()?.push({ stop: true, t: Date.now() })
  if (current) {
    try {
      current.src.onended = null
      current.src.stop()
    } catch {
      /* already stopped */
    }
    current.resolve()
    current = null
  }
  if (timerMouth) {
    clearInterval(timerMouth)
    timerMouth = null
  }
  if (meter) {
    clearInterval(meter)
    meter = null
  }
  mouthStore.set(0)
  levelStore.set(0)
  talkingStore.set(false)
}

export interface Speech {
  duration: number
  ended: Promise<void>
  voiced: boolean
}

let liveTtsOk = true

/**
 * Say a line. Static clip when one exists (works offline), otherwise live /api/tts,
 * otherwise mouth moves on a timer for a reading-speed duration.
 */
export async function speak(lang: Lang, text: string, clip?: string, opts: { live?: boolean } = {}): Promise<Speech> {
  stopSpeech()
  await manifestReady
  let buf: AudioBuffer | null = null
  let src = ''
  if (!mutedStore.get() && ctx) {
    if (clip && manifest?.[lang]?.includes(clip)) buf = await loadBuffer((src = `/audio/${lang}/${clip}.mp3`))
    else if (opts.live !== false && liveTtsOk && navigator.onLine && localStorage.getItem('shalabai.aul') !== '1') {
      buf = await loadBuffer('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, lang }),
      })
    }
  }
  if (buf && ctx && analyser && !mutedStore.get()) {
    audioLog()?.push({ src: src || `live:${text}`, t: Date.now() })
    return playBuffer(buf)
  }
  return timerSpeech(text)
}

function playBuffer(buf: AudioBuffer): Speech {
  const src = ctx!.createBufferSource()
  src.buffer = buf
  src.connect(analyser!)
  let resolve!: () => void
  const ended = new Promise<void>((r) => (resolve = r))
  current = { src, resolve }
  src.onended = () => {
    if (current?.src === src) stopSpeech()
  }
  talkingStore.set(true)
  const td = new Float32Array(analyser!.fftSize)
  const fd = new Uint8Array(analyser!.frequencyBinCount)
  let smooth = 0
  meter = window.setInterval(() => {
    analyser!.getFloatTimeDomainData(td)
    let sum = 0
    for (let i = 0; i < td.length; i++) sum += td[i] * td[i]
    const rms = Math.sqrt(sum / td.length)
    smooth = smooth * 0.55 + rms * 0.45
    analyser!.getByteFrequencyData(fd)
    let lo = 0
    let hi = 0
    for (let i = 2; i < 24; i++) lo += fd[i]
    for (let i = 24; i < 120; i++) hi += fd[i]
    const loRatio = lo / (lo + hi * 0.45 + 1)
    let shape = 0
    if (smooth > 0.11) shape = loRatio > 0.62 ? 3 : 2
    else if (smooth > 0.045) shape = 2
    else if (smooth > 0.015) shape = 1
    mouthStore.set(shape)
    levelStore.set(Math.min(1, smooth * 5))
  }, 50)
  src.start()
  return { duration: buf.duration, ended, voiced: true }
}

function timerSpeech(text: string): Speech {
  const duration = Math.max(1.2, text.length * 0.058)
  talkingStore.set(true)
  const seq = [1, 2, 3, 2, 1, 0, 2, 1, 3, 0]
  let i = 0
  timerMouth = window.setInterval(() => {
    mouthStore.set(seq[i++ % seq.length])
    levelStore.set(0.3 + 0.2 * Math.sin(i))
  }, 95)
  let resolve!: () => void
  const ended = new Promise<void>((r) => (resolve = r))
  const t = window.setTimeout(() => {
    if (timerMouth) stopSpeech()
    resolve()
  }, duration * 1000)
  current = {
    src: { stop: () => clearTimeout(t), onended: null } as unknown as AudioBufferSourceNode,
    resolve,
  }
  return { duration, ended, voiced: false }
}

/** Warm the cache for a list of static clips (so the next task is instant / offline). */
export async function prefetchClips(lang: Lang, clips: string[]) {
  await manifestReady
  for (const c of clips) if (manifest?.[lang]?.includes(c)) void fetch(`/audio/${lang}/${c}.mp3`).catch(() => {})
}

export function markLiveTtsBroken() {
  liveTtsOk = false
}
