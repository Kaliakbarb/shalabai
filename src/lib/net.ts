import { useEffect, useState } from 'react'
import { aulOn, subscribeAul } from './aul'

export interface Health {
  online: boolean
  llm: boolean
  tts: boolean
}

let cached: Health = { online: navigator.onLine, llm: false, tts: false }
const ls = new Set<(h: Health) => void>()

async function probe() {
  if (!navigator.onLine || aulOn()) {
    cached = { online: false, llm: false, tts: false }
  } else {
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 5000)
      const r = await fetch('/api/health', { signal: ctrl.signal, cache: 'no-store' })
      clearTimeout(t)
      const j = await r.json()
      cached = { online: true, llm: !!j.llm, tts: !!j.tts }
    } catch {
      cached = { online: navigator.onLine, llm: false, tts: false }
    }
  }
  ls.forEach((l) => l(cached))
}

subscribeAul(() => void probe())
window.addEventListener('online', probe)
window.addEventListener('offline', probe)
void probe()

export const getHealth = () => cached

export function useHealth() {
  const [h, setH] = useState(cached)
  useEffect(() => {
    ls.add(setH)
    setH(cached)
    return () => {
      ls.delete(setH)
    }
  }, [])
  return h
}

export async function postJson<T>(url: string, body: unknown, timeoutMs: number): Promise<T> {
  if (aulOn()) throw Object.assign(new Error('aul'), { status: 0 })
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw Object.assign(new Error(j.error || `http ${r.status}`), { status: r.status, body: j })
    return j as T
  } finally {
    clearTimeout(t)
  }
}
