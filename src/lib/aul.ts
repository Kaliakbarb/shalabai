/** «Режим аула»: forced offline. Blocks every /api fetch, survives reloads. */
import { useSyncExternalStore } from 'react'

const KEY = 'shalabai.aul'
let on = (() => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
})()
const ls = new Set<() => void>()

export const aulOn = () => on
export function setAul(v: boolean) {
  on = v
  try {
    localStorage.setItem(KEY, v ? '1' : '0')
  } catch {
    /* ignore */
  }
  ls.forEach((l) => l())
}
const sub = (l: () => void) => {
  ls.add(l)
  return () => {
    ls.delete(l)
  }
}
export const useAul = () => useSyncExternalStore(sub, aulOn)
export const subscribeAul = sub
