import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'framer-motion'
import { TASKS, type Lang } from './content/tasks'
import { DICT } from './i18n'
import Cover from './components/Cover'
import TaskSpread from './components/TaskSpread'
import Diary from './components/Diary'
import OwnText from './components/OwnText'
import Journal from './components/Journal'
import { AulSwitch, DeskGrain, DeskItem, Eraser, Lamp, LangStickers, Ruler, Speaker } from './components/DeskObjects'
import { mutedStore, prefetchClips, setMuted, stopSpeech, unlockAudio } from './lib/audio'
import { loadName, loadProgress, pickNext, resetProgress, saveName, saveResult } from './lib/progress'
import { useHealth } from './lib/net'
import { startModel } from './lib/ml'
import { setAul, useAul } from './lib/aul'
import { sfx } from './lib/sfx'
import Shalabai from './components/Shalabai'
import type { Emotion } from './components/shalabaiPoses'

/** ?emotions=1 — every pose side by side (design check: hands never touch the face) */
function EmotionSheet() {
  const all: Emotion[] = ['idle', 'smug', 'argue', 'think', 'oops', 'happy']
  return (
    <div className="desk" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, padding: 40, height: 'auto' }}>
      <DeskGrain />
      {all.map((e) => (
        <figure key={e} style={{ margin: 0, textAlign: 'center' }}>
          <Shalabai emotion={e} size="100%" />
          <figcaption style={{ fontFamily: 'var(--hand)', fontSize: 30, fontWeight: 700 }}>{e}</figcaption>
        </figure>
      ))}
    </div>
  )
}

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

/** light by default (projectors); the desk lamp switches the night on */
function useNight(): [boolean, () => void] {
  const [night, setNight] = useState(() => {
    try {
      return localStorage.getItem('shalabai.theme') === 'dark'
    } catch {
      return false
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = night ? 'dark' : 'light'
  }, [night])
  return [
    night,
    () =>
      setNight((d) => {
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
  const params = new URLSearchParams(location.search)
  const [lang, setLang] = useState<Lang>(initialLang)
  const [name, setName] = useState(loadName)
  const [screen, setScreen] = useState<Screen>(() => (params.get('screen') as Screen) || 'cover')
  const [taskIdx, setTaskIdx] = useState(() => Math.max(0, Math.min(TASKS.length - 1, Number(params.get('task') || 1) - 1)))
  const [progress, setProgress] = useState(loadProgress)
  const [night, toggleNight] = useNight()
  const muted = useSyncExternalStore(mutedStore.sub, mutedStore.get)
  const aul = useAul()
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

  /** 3D page turn: the old right page lifts to the spine, the new left page lands from it (600 ms) */
  const turnPage = async (apply: () => void) => {
    const r = rightRef.current
    void sfx('page')
    if (reduce || !r || !r.animate) {
      apply()
      return
    }
    const mobile = window.matchMedia('(max-width: 900px)').matches
    const out = mobile ? 'rotateX(80deg)' : 'rotateY(-90deg)'
    await r.animate([{ transform: 'none' }, { transform: out }], { duration: 300, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished.catch(() => {})
    apply()
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    const l = leftRef.current
    l?.animate([{ transform: mobile ? 'rotateX(-80deg)' : 'rotateY(90deg)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.6,.5,1)' })
  }

  const task = TASKS[taskIdx]
  const done = TASKS.map((x) => !!progress[x.id]?.done)
  const nextIdx = () => pickNext(TASKS, progress, taskIdx)
  /** the diary opens once every skill has a solved task (and again at the very end) */
  const skillsCovered = (['locate', 'integrate', 'evaluate'] as const).every((sk) => TASKS.some((x) => x.skill === sk && progress[x.id]?.done))
  const [diaryShown, setDiaryShown] = useState(false)
  const wantDiary = (skillsCovered && !diaryShown) || nextIdx() < 0
  const judgeIsAi = health.online && health.llm && !aul

  const top = (
    <header className="desk-top">
      <LangStickers lang={lang} onLang={setLang} />
      <AulSwitch on={aul} onToggle={() => setAul(!aul)} label={t.aul} note={t.aulNote} />
      <span className="judge-note">{judgeIsAi ? t.judgeNowAi : t.judgeNowBrain}</span>
      <div className="grow" />
      {screen !== 'cover' && (
        <>
          <DeskItem kind="book" label={t.tabs.book} active={screen === 'book' || screen === 'diary'} onClick={() => go('book')} />
          <DeskItem kind="sheet" label={t.tabs.own} active={screen === 'own'} onClick={() => go('own')} />
          <DeskItem kind="journal" label={t.tabs.journal} active={screen === 'journal'} onClick={() => go('journal')} />
        </>
      )}
      <Lamp night={night} onToggle={toggleNight} label={t.lamp} />
      <Speaker on={!muted} onToggle={() => setMuted(!muted)} label={muted ? t.soundOff : t.soundOn} />
    </header>
  )

  if (params.get('emotions')) return <EmotionSheet />

  return (
    <div className="desk">
      <DeskGrain />
      {top}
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
        <main className={`desk-main${screen === 'journal' ? ' solo' : ''}`}>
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
              onSolved={(o) => {
                saveResult({ id: task.id, skill: task.skill, ...o, done: true, at: Date.now() })
                setProgress(loadProgress())
              }}
              onNext={() => {
                stopSpeech()
                const n = nextIdx()
                if (wantDiary) {
                  setDiaryShown(true)
                  void turnPage(() => setScreen('diary'))
                } else if (n >= 0) void turnPage(() => setTaskIdx(n))
              }}
              nextLabel={wantDiary ? t.toDiary : t.next}
            />
          )}
          {screen === 'diary' && (
            <Diary
              lang={lang}
              name={name}
              onAgain={() => {
                resetProgress()
                setProgress({})
                setTaskIdx(0)
                go('book')
              }}
              onOwn={() => go('own')}
              onMore={
                nextIdx() >= 0
                  ? () => {
                      setTaskIdx(nextIdx())
                      go('book')
                    }
                  : undefined
              }
            />
          )}
          {screen === 'own' && <OwnText key={lang} lang={lang} name={name} online={health.online && !aul} llm={health.llm && !aul} />}
          {screen === 'journal' && <Journal lang={lang} />}
        </main>
      )}
      {screen !== 'cover' && (
        <footer className="desk-bottom">
          <Ruler
            total={TASKS.length}
            current={screen === 'book' ? taskIdx : -1}
            done={done}
            label={t.progress}
            onPick={(i) => {
              stopSpeech()
              setTaskIdx(i)
              setScreen('book')
            }}
          />
          <Eraser
            label={t.eraser}
            onClick={() => {
              resetProgress()
              setProgress({})
              setTaskIdx(0)
              go('book')
            }}
          />
        </footer>
      )}
      <div className="lamp-light" aria-hidden="true" />
    </div>
  )
}
