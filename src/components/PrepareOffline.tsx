import { useState } from 'react'
import type { Lang } from '../content/tasks'
import { modelFailed, modelReady, onModelProgress, onModelReady, startModel } from '../lib/ml'
import { setAul } from '../lib/aul'

type StepState = 'wait' | 'run' | 'ok' | 'fail'
const L = {
  ru: {
    go: 'Подготовить к уроку без интернета',
    steps: ['Программа и шрифты', 'Голос Шалабая', 'Звуки на парте', 'Нейросеть e5 (около 120 МБ)'],
    done: 'Готово: можно отключать интернет',
    partial: 'Почти готово: без нейросети судит офлайн-мозг по правилам',
    aul: 'Включить Режим аула',
  },
  kk: {
    go: 'Сабаққа интернетсіз дайындау',
    steps: ['Бағдарлама мен қаріптер', 'Шалабайдың дауысы', 'Үстелдегі дыбыстар', 'e5 нейрожелісі (шамамен 120 МБ)'],
    done: 'Дайын: интернетті өшіруге болады',
    partial: 'Дайын дерлік: нейрожеліcіз офлайн-ми ережемен тексереді',
    aul: 'Ауыл режимін қосу',
  },
}

async function warm(urls: string[], onEach?: () => void) {
  let ok = 0
  await Promise.all(
    urls.map(async (u) => {
      try {
        const r = await fetch(u, { cache: 'reload' })
        if (r.ok) ok++
      } catch {
        /* counted as missing */
      }
      onEach?.()
    }),
  )
  return ok
}

/** Teacher's button: pulls everything the lesson needs into the browser caches, step by step. */
export default function PrepareOffline({ lang }: { lang: Lang }) {
  const t = L[lang]
  const [state, setState] = useState<StepState[]>(['wait', 'wait', 'wait', 'wait'])
  const [pct, setPct] = useState<number[]>([0, 0, 0, 0])
  const [finished, setFinished] = useState<null | 'full' | 'partial'>(null)
  const set = (i: number, s: StepState, p?: number) => {
    setState((a) => a.map((x, k) => (k === i ? s : x)))
    if (p != null) setPct((a) => a.map((x, k) => (k === i ? p : x)))
  }

  const run = async () => {
    setFinished(null)
    // 1. app shell: the service worker precaches it; make sure it is installed and every asset is fetched once
    set(0, 'run')
    try {
      await navigator.serviceWorker?.ready
      const html = await (await fetch('/', { cache: 'reload' })).text()
      const assets = [...new Set([...html.matchAll(/\/assets\/[^"'\s)]+/g)].map((m) => m[0]))]
      await warm(assets)
      set(0, 'ok', 1)
    } catch {
      set(0, 'fail')
    }
    // 2. voice
    set(1, 'run')
    try {
      const m: Record<string, string[]> = await (await fetch('/audio/manifest.json', { cache: 'reload' })).json()
      const urls = Object.entries(m).flatMap(([l, ids]) => ids.map((id) => `/audio/${l}/${id}.mp3`))
      let n = 0
      await warm(urls, () => set(1, 'run', ++n / urls.length))
      set(1, 'ok', 1)
    } catch {
      set(1, 'fail')
    }
    // 3. sfx
    set(2, 'run')
    const sfxOk = await warm(['scratch', 'stamp', 'page', 'lift'].map((s) => `/sfx/${s}.mp3`))
    set(2, sfxOk ? 'ok' : 'fail', 1)
    // 4. e5
    set(3, 'run')
    const ok = await new Promise<boolean>((resolve) => {
      if (modelReady()) return resolve(true)
      const offP = onModelProgress((p) => set(3, 'run', p))
      const offR = onModelReady(() => {
        offP()
        offR()
        resolve(true)
      })
      startModel()
      const poll = setInterval(() => {
        if (modelFailed()) {
          clearInterval(poll)
          resolve(false)
        }
        if (modelReady()) clearInterval(poll)
      }, 500)
    })
    set(3, ok ? 'ok' : 'fail', ok ? 1 : undefined)
    setFinished(ok ? 'full' : 'partial')
  }

  const busy = state.includes('run')
  return (
    <div className="prepare">
      <button className="sticker yellow" onClick={run} disabled={busy}>
        {t.go}
      </button>
      {state.some((s) => s !== 'wait') && (
        <ol className="prepare-steps">
          {t.steps.map((s, i) => (
            <li key={i} className={state[i]}>
              <svg className="mark" width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
                {state[i] === 'ok' && <path d="M 2 9 L 8 15 L 20 2" fill="none" stroke="#D92B21" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                {state[i] === 'fail' && <path d="M 4 9 H 18" stroke="#8A8F99" strokeWidth="2.6" strokeLinecap="round" />}
                {state[i] === 'run' && <circle cx="11" cy="9" r="5" fill="none" stroke="#1D3BB3" strokeWidth="2.2" strokeDasharray="4 3" />}
              </svg>
              {s}
              {state[i] === 'run' && pct[i] > 0 && pct[i] < 1 && <em> {Math.round(pct[i] * 100)}%</em>}
            </li>
          ))}
        </ol>
      )}
      {finished && (
        <div className="prepare-done">
          <p className={finished === 'full' ? 'note-red' : 'note-pencil'}>{finished === 'full' ? t.done : t.partial}</p>
          <button className="phrase-btn" onClick={() => setAul(true)}>
            {t.aul}
          </button>
        </div>
      )}
    </div>
  )
}
