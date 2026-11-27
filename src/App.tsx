import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { TASKS, type Lang } from './content/tasks'
import { DICT } from './i18n'
import Cover from './components/Cover'
import TaskSpread from './components/TaskSpread'
import Diary from './components/Diary'
import OwnText from './components/OwnText'
import Journal from './components/Journal'
import { SoundIcon, ThemeIcon } from './components/bits'
import { mutedStore, prefetchClips, setMuted, stopSpeech, unlockAudio } from './lib/audio'
import { loadName, saveName, saveResult } from './lib/progress'
import { useHealth } from './lib/net'
import { startModel } from './lib/ml'
import { useSyncExternalStore } from 'react'

type Screen = 'cover' | 'book' | 'diary' | 'own' | 'journal'

function initialLang(): Lang {
  try {
    const v = localStorage.getItem('shalabai.lang')
    if (v === 'kk' || v === 'ru') return v
  } catch {
    /* ignore */
  }
  return 'ru'
}

function useTheme(): [boolean, () => void] {
  const sys = () => window.matchMedia('(prefers-color-scheme: dark)').matches
  const [dark, setDark] = useState(() => {
    try {
      const v = localStorage.getItem('shalabai.theme')
      if (v) return v === 'dark'
    } catch {
      /* ignore */
    }
    return sys()
  })
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return [
    dark,
    () =>
      setDark((d) => {
        try {
          localStorage.setItem('shalabai.theme', d ? 'light' : 'dark')
        } catch {
          /* ignore */
        }
        return !d
      }),
  ]
}

export default function App() {
  const [lang, setLang] = useState<Lang>(initialLang)
  const [name, setName] = useState(loadName)
  const [screen, setScreen] = useState<Screen>(() => (new URLSearchParams(location.search).get('screen') as Screen) || 'cover')
  const [taskIdx, setTaskIdx] = useState(() => Math.max(0, Math.min(2, Number(new URLSearchParams(location.search).get('task') || 1) - 1)))
  const [dark, toggleTheme] = useTheme()
  const muted = useSyncExternalStore(mutedStore.sub, mutedStore.get)
  const health = useHealth()
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.lang = lang === 'kk' ? 'kk' : 'ru'
    try {
      localStorage.setItem('shalabai.lang', lang)
    } catch {
      /* ignore */
    }
  }, [lang])

  useEffect(() => {
    // the embedding model streams in behind the first screen
    const id = window.setTimeout(startModel, 2500)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    const clips = ['greet', 'miss', 'reading', 'final', ...TASKS.flatMap((x) => ['shalabai', 'argue', 'hint', 'concede'].map((f) => `${x.id}.${f}`))]
    void prefetchClips(lang, clips)
  }, [lang])

  const go = (s: Screen) => {
    stopSpeech()
    unlockAudio()
    setScreen(s)
  }

  /** 3D page turn: old right page lifts to the spine, new left page lands from it (600 ms) */
  const turnPage = async (apply: () => void) => {
    const r = rightRef.current
    if (reduce || !r || !r.animate) {
      apply()
      return
    }
    const mobile = window.matchMedia('(max-width: 1023px)').matches
    const out = mobile ? 'rotateX(80deg)' : 'rotateY(-90deg)'
    await r.animate([{ transform: 'none' }, { transform: out }], { duration: 300, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished.catch(() => {})
    apply()
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    const l = leftRef.current
    const inn = mobile ? 'rotateX(-80deg)' : 'rotateY(90deg)'
    l?.animate([{ transform: inn }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.6,.5,1)' })
  }

  const task = TASKS[taskIdx]
  const last = taskIdx === TASKS.length - 1

  return (
    <div className="desk">
      <header className="topbar">
        <div className="lang-sticker" role="group" aria-label="Язык / Тіл">
          <button aria-pressed={lang === 'ru'} onClick={() => setLang('ru')}>
            RU
          </button>
          <button aria-pressed={lang === 'kk'} onClick={() => setLang('kk')}>
            ҚАЗ
          </button>
        </div>
        <div className="grow" />
        <div className={`status-badge${health.online && health.llm ? ' on' : ''}`} title={health.online && health.llm ? t.online : t.offline}>
          <i />
          <span>{health.online && health.llm ? t.online : t.offline}</span>
        </div>
        <button className="icon-btn" onClick={toggleTheme} aria-label={dark ? 'Светлая тема' : 'Тёмная тема'} title={dark ? 'Светлая тема' : 'Тёмная тема'}>
          <ThemeIcon dark={dark} />
        </button>
        <button className="icon-btn" onClick={() => setMuted(!muted)} aria-label={muted ? t.soundOff : t.soundOn} aria-pressed={!muted} title={muted ? t.soundOff : t.soundOn}>
          <SoundIcon on={!muted} />
        </button>
      </header>

      {screen === 'cover' ? (
        <Cover
          lang={lang}
          name={name}
          onName={(n) => {
            setName(n)
            saveName(n)
          }}
          onStart={() => go('book')}
        />
      ) : (
        <main className="book">
          <nav className="tabs" aria-label="Разделы">
            <button className="tab t-book" aria-current={screen === 'book' || screen === 'diary' ? 'page' : undefined} onClick={() => go('book')}>
              {t.tabs.book}
            </button>
            <button className="tab t-own" aria-current={screen === 'own' ? 'page' : undefined} onClick={() => go('own')}>
              {t.tabs.own}
            </button>
            <button className="tab t-journal" aria-current={screen === 'journal' ? 'page' : undefined} onClick={() => go('journal')}>
              {t.tabs.journal}
            </button>
          </nav>
          <div className="spread">
            <span className="staple" style={{ top: '22%' }} aria-hidden="true" />
            <span className="staple" style={{ top: '74%' }} aria-hidden="true" />
            {screen === 'book' && (
              <TaskSpread
                key={`${task.id}-${lang}`}
                lang={lang}
                name={name}
                task={task[lang]}
                skill={task.skill}
                number={taskIdx + 1}
                clipPrefix={task.id}
                pages={[taskIdx * 2 + 2, taskIdx * 2 + 3]}
                leftRef={leftRef}
                rightRef={rightRef}
                onSolved={(o) => saveResult({ id: task.id, skill: task.skill, ...o, done: true, at: Date.now() })}
                onNext={() => {
                  stopSpeech()
                  if (last) void turnPage(() => setScreen('diary'))
                  else void turnPage(() => setTaskIdx((i) => i + 1))
                }}
                nextLabel={last ? t.toDiary : t.next}
              />
            )}
            {screen === 'diary' && (
              <Diary
                lang={lang}
                name={name}
                onAgain={() => {
                  setTaskIdx(0)
                  go('book')
                }}
                onOwn={() => go('own')}
              />
            )}
            {screen === 'own' && <OwnText key={lang} lang={lang} name={name} online={health.online} llm={health.llm} />}
            {screen === 'journal' && <Journal lang={lang} />}
          </div>
        </main>
      )}
    </div>
  )
}
