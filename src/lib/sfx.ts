/** Short quiet desk sounds (public/sfx/*.mp3). Only after the first click; the desk speaker mutes them. */
import { getAudio } from './audio'

export type Sfx = 'scratch' | 'stamp' | 'page' | 'lift'
const cache = new Map<Sfx, Promise<AudioBuffer | null>>()
const GAIN: Record<Sfx, number> = { scratch: 0.35, stamp: 0.6, page: 0.45, lift: 0.3 }

function load(name: Sfx) {
  let p = cache.get(name)
  if (!p) {
    p = (async () => {
      const { ctx } = getAudio()
      if (!ctx) return null
      try {
        const r = await fetch(`/sfx/${name}.mp3`)
        if (!r.ok) return null
        return await ctx.decodeAudioData(await r.arrayBuffer())
      } catch {
        return null
      }
    })()
    cache.set(name, p)
    p.then((b) => !b && cache.delete(name))
  }
  return p
}

export async function sfx(name: Sfx, opts: { maxMs?: number } = {}) {
  const { ctx, muted } = getAudio()
  if (!ctx || muted) return
  const buf = await load(name)
  if (!buf) return
  const src = ctx.createBufferSource()
  const g = ctx.createGain()
  g.gain.value = GAIN[name]
  src.buffer = buf
  src.connect(g).connect(ctx.destination)
  src.start()
  if (opts.maxMs) {
    g.gain.setTargetAtTime(0, ctx.currentTime + opts.maxMs / 1000, 0.04)
    src.stop(ctx.currentTime + opts.maxMs / 1000 + 0.3)
  }
}
