import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LINES, type Lang, type Skill, type Task } from '../content/tasks'
import { DICT, todayLabel } from '../i18n'
import { speak, stopSpeech } from '../lib/audio'
import { judge } from '../lib/judge'
import { heatMap, modelReady, onModelReady } from '../lib/ml'
import {
  GLYPH_2,
  GLYPH_5_BODY,
  GLYPH_5_FLAG,
  GLYPH_SLASH,
  clearInk,
  glyphIn,
  makeStage,
  penMove,
  penStroke,
  roughEllipse,
  showPen,
  strikeThrough,
  wait,
  writeText,
} from '../lib/pen'
import Shalabai, { type Emotion } from './Shalabai'
import { Bubble, Fingerprint, HandCircle, MicButton, StampFilter } from './bits'

export interface TaskOutcome {
  wrongClicks: number
  attempts: number
}

interface Props {
  lang: Lang
  name: string
  task: Task
  skill: Skill
  number: number | string
  /** id prefix of the static audio clips for this task (built-in tasks only) */
  clipPrefix?: string
  pages: [number, number]
  onSolved: (o: TaskOutcome) => void
  onNext: () => void
  nextLabel: string
  leftRef?: React.RefObject<HTMLDivElement | null>
  rightRef?: React.RefObject<HTMLDivElement | null>
}

type Phase = 'answer' | 'find' | 'explain' | 'judging' | 'final' | 'done'

const heatColor = (v: number, dark: boolean) => {
  const c0 = [29, 59, 179]
  const c1 = [233, 104, 30]
  const c = c0.map((a, i) => Math.round(a + (c1[i] - a) * v))
  const a = (dark ? 0.16 : 0.08) + v * (dark ? 0.3 : 0.26)
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`
}

const isMobile = () => window.matchMedia('(max-width: 1023px)').matches
const scrollToEl = (el: Element | null) => {
  if (el && isMobile()) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
}

export default function TaskSpread(props: Props) {
  const { lang, name, task, skill, number, clipPrefix, pages, onSolved, onNext, nextLabel } = props
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<Phase>('answer')
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const [bubble, setBubble] = useState<string | null>(null)
  const [shown, setShown] = useState(0)
  const [marker, setMarker] = useState(false)
  const [heat, setHeat] = useState<number[] | null>(null)
  const [shake, setShake] = useState<number | null>(null)
  const [explanation, setExplanation] = useState('')
  const [stamp, setStamp] = useState(false)
  const wrong = useRef(0)
  const attempts = useRef(0)
  const alive = useRef(true)
  const leftLocal = useRef<HTMLDivElement>(null)
  const rightLocal = useRef<HTMLDivElement>(null)
  const leftPage = props.leftRef ?? leftLocal
  const rightPage = props.rightRef ?? rightLocal
  const lineEls = useRef<(HTMLLIElement | null)[]>([])
  const answerEl = useRef<HTMLSpanElement>(null)
  const correctionEl = useRef<HTMLDivElement>(null)
  const gradeEl = useRef<HTMLDivElement>(null)
  const g2El = useRef<HTMLDivElement>(null)
  const g5El = useRef<HTMLDivElement>(null)
  const noteEl = useRef<HTMLDivElement>(null)
  const portraitEl = useRef<HTMLDivElement>(null)
  const actionEl = useRef<HTMLDivElement>(null)
  const inkEl = useRef<HTMLDivElement>(null)
  const [portraitSeen, setPortraitSeen] = useState(true)
  useEffect(() => {
    const el = portraitEl.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setPortraitSeen(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const dark = typeof document !== 'undefined' && getComputedStyle(document.documentElement).colorScheme === 'dark'

  const clip = (f: 'shalabai' | 'argue' | 'hint' | 'concede') => (clipPrefix ? `${clipPrefix}.${f}` : undefined)

  const say = useCallback(
    async (text: string, clipId?: string, live = true) => {
      setBubble(text)
      const sp = await speak(lang, text, clipId, { live })
      await sp.ended
    },
    [lang],
  )

  /* --- 2.3 Shalabai answers: voice + blue handwriting in sync --- */
  useEffect(() => {
    alive.current = true
    let typer = 0
    ;(async () => {
      await wait(450)
      if (!alive.current) return
      setEmotion('smug')
      setMarker(true)
      const sp = await speak(lang, task.shalabai, clip('shalabai'), { live: !clipPrefix })
      if (!alive.current) return
      const total = task.shalabai.length
      const ms = Math.max(800, sp.duration * 1000 * 0.9)
      const t0 = performance.now()
      typer = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms)
        setShown(Math.ceil(total * k))
        if (k >= 1) clearInterval(typer)
      }, 40)
      await sp.ended
      if (!alive.current) return
      setShown(total)
      setPhase('find')
      setEmotion('smug')
    })()
    return () => {
      alive.current = false
      clearInterval(typer)
      stopSpeech()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task])

  /* --- hot / cold heat map (embeddings, or index distance as fallback) --- */
  const computeHeat = useCallback(async () => {
    const fallback = () =>
      task.sentences.map((_, i) => {
        const d = Math.min(...task.evidence.map((e) => Math.abs(e - i)))
        return Math.max(0, 1 - d / Math.max(2, task.sentences.length - 1))
      })
    let h: number[] | null = null
    if (modelReady()) h = await heatMap(task.question, task.correct, task.sentences)
    if (!alive.current) return
    setHeat(h ?? fallback())
  }, [task])

  useEffect(() => {
    if (!heat || modelReady()) return
    // model finished loading later: upgrade the fallback map to the real one
    return onModelReady(() => void computeHeat())
  }, [heat, computeHeat])

  /* --- 2.5 the child points at a line --- */
  const pick = async (i: number) => {
    if (phase !== 'find') return
    if (task.evidence.includes(i)) {
      setPhase('explain')
      setHeat(null)
      const left = leftPage.current!
      const st = makeStage(left)
      void penStroke(st, roughEllipse(st, lineEls.current[i]!.getBoundingClientRect()), 400, { follow: false, width: 2.6 })
      setEmotion('argue')
      // the teacher puts the "2" in the grade circle
      const rs = makeStage(inkEl.current!)
      showPen(rs, true)
      const g2 = g2El.current!.getBoundingClientRect()
      await penStroke(rs, glyphIn(rs, g2, GLYPH_2), 520, { width: 3.4 })
      void penMove(rs, rs.root.clientWidth + 60, 120, 380).then(() => showPen(rs, false))
      if (!alive.current) return
      setTimeout(() => scrollToEl(actionEl.current), 250)
      await say(task.argue, clip('argue'), !clipPrefix)
    } else {
      wrong.current++
      setShake(i)
      setTimeout(() => setShake(null), 420)
      setEmotion('smug')
      void computeHeat()
      await say(LINES[lang].miss, 'miss', false)
    }
  }

  /* --- 2.6 explanation → judge --- */
  const submit = async () => {
    const ex = explanation.trim()
    if (!ex || phase !== 'explain') return
    setPhase('judging')
    setEmotion('think')
    setBubble(t.thinking)
    stopSpeech()
    attempts.current++
    const v = await judge(lang, task, ex, attempts.current)
    if (!alive.current) return
    if (v.convinced) return finale()
    setPhase('explain')
    setEmotion('argue')
    if (attempts.current % 2 === 0) await say(task.hint, clip('hint'), !clipPrefix)
    else if (v.reply) await say(v.reply, undefined, true)
    else await say(task.argue, clip('argue'), !clipPrefix)
  }

  /* --- 2.7 the red pen: strike, rewrite, 2 → 5, praise in the margin --- */
  const finale = async () => {
    setPhase('final')
    setEmotion('oops')
    const speech = say(task.concede, clip('concede'), !clipPrefix)
    const st = makeStage(inkEl.current!)
    scrollToEl(answerEl.current)
    showPen(st, true)
    await wait(isMobile() ? 600 : 300)
    await strikeThrough(st, answerEl.current!)
    await wait(120)
    await writeText(st, correctionEl.current!, 58)
    await wait(140)
    await penStroke(st, glyphIn(st, g2El.current!.getBoundingClientRect(), GLYPH_SLASH, 0.9), 260, { width: 3.4 })
    const g5 = g5El.current!.getBoundingClientRect()
    await penStroke(st, glyphIn(st, g5, GLYPH_5_BODY, 1.15), 560, { width: 4.6 })
    await penStroke(st, glyphIn(st, g5, GLYPH_5_FLAG, 1.15), 200, { width: 4.6 })
    await wait(160)
    await writeText(st, noteEl.current!, 48)
    await penMove(st, st.root.clientWidth + 70, st.root.clientHeight - 40, 420)
    showPen(st, false)
    await speech
    if (!alive.current) return
    setEmotion('happy')
    setStamp(true)
    setBubble(null)
    setPhase('done')
    onSolved({ wrongClicks: wrong.current, attempts: attempts.current })
  }

  useEffect(() => {
    const l = leftPage.current
    const r = inkEl.current
    return () => {
      if (l) clearInk(makeStage(l))
      if (r) clearInk(makeStage(r))
    }
  }, [task, leftPage])

  const answer = task.shalabai
  const findable = phase === 'find'

  return (
    <>
      <StampFilter />
      <div className="page left" ref={leftPage}>
        <div className="margin-date" aria-label={t.dateWord}>
          {todayLabel(lang)}
        </div>
        <p className="classwork">{t.classwork}</p>
        <div className="task-head">
          <div className="task-num" aria-label={`${t.taskWord} ${number}`}>
            <HandCircle />
            <span>{number}</span>
          </div>
          <h1 className="task-title">{task.title}</h1>
        </div>
        <ol className={`sentences${findable ? ' pickable' : ''}`}>
          {task.sentences.map((s, i) => (
            <li
              key={i}
              ref={(el) => {
                lineEls.current[i] = el
              }}
              className={`sentence${shake === i ? ' shake' : ''}`}
              style={heat ? { backgroundColor: heatColor(heat[i], dark) } : undefined}
              role={findable ? 'button' : undefined}
              tabIndex={findable ? 0 : undefined}
              onClick={() => void pick(i)}
              onKeyDown={(e) => {
                if (findable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  void pick(i)
                }
              }}
            >
              <span className="ln-no" aria-hidden="true">
                {i + 1}
              </span>
              {i === task.used ? (
                <>
                  <span className="marker">
                    <motion.span
                      className="marker-swipe"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: marker ? 1 : 0 }}
                      transition={{ duration: reduce ? 0 : 0.55, ease: [0.5, 0, 0.3, 1] }}
                    />
                    <span className="txt">{s}</span>
                  </span>
                  <AnimatePresence>
                    {marker && (
                      <motion.span className="looked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 0.5 }}>
                        <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">
                          <path d="M24 9 C 16 11, 9 9, 3 5 M3 5 L 9 4 M3 5 L 6 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        {t.lookedHere}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <span className="txt">{s}</span>
              )}
            </li>
          ))}
        </ol>
        <div className="question">
          <b>{t.question}:</b> {task.question}
        </div>
        {heat && findable && <div className="heat-note">{t.heatHint}</div>}
        <div className="page-num">{pages[0]}</div>
      </div>

      <div className="page right" ref={rightPage}>
        <Fingerprint />
        <div className="sh-head">
          <div className="sh-portrait" ref={portraitEl}>
            <Shalabai emotion={emotion} size="100%" />
          </div>
          <Bubble text={bubble} />
        </div>
        {createPortal(
        <AnimatePresence>
          {!portraitSeen && (phase === 'find' || phase === 'explain' || phase === 'judging') && (
            <motion.div
              className="mini-sh"
              aria-hidden="true"
              initial={{ y: 120 }}
              animate={{ y: 0 }}
              exit={{ y: 140 }}
              transition={{ duration: reduce ? 0 : 0.25 }}
            >
              <div className="mini-face">
                <Shalabai emotion={emotion} size="100%" />
              </div>
              {bubble && <div className="mini-bubble">{bubble}</div>}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
        )}

        <div className="ink-stage" ref={inkEl}>
        <div className="answer-row">
          <div>
            <div className="label">{t.answer}</div>
            <div className="correction" ref={correctionEl}>
              {task.correct}
            </div>
            <div className="answer" aria-live="polite">
              <span ref={answerEl}>
                {answer.slice(0, shown)}
                <span className="rest">{answer.slice(shown)}</span>
              </span>
            </div>
          </div>
          <div className="grade" ref={gradeEl}>
            <span className="label">{t.grade}</span>
            <svg className="grade-ring" viewBox="0 0 70 70" aria-hidden="true">
              <path d="M35 5 C 52 4, 65 17, 65 35 C 65 52, 52 65, 35 65 C 17 65, 5 52, 6 34 C 7 18, 19 7, 37 6" fill="none" stroke="var(--pencil)" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <div className="g2" ref={g2El} />
            <div className="g5" ref={g5El} />
          </div>
        </div>

        <div className="action" ref={actionEl}>
          {phase === 'find' && (
            <motion.div className="instruction" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden="true" style={{ flex: 'none', marginTop: 2 }}>
                <path d="M32 12 C 22 14, 12 13, 3 11 M3 11 L 11 5 M3 11 L 10 19" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
              <div>
                {t.findLine}
                <small>{t.findLineSub}</small>
              </div>
            </motion.div>
          )}
          {(phase === 'explain' || phase === 'judging') && (
            <motion.form
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={(e) => {
                e.preventDefault()
                void submit()
              }}
            >
              <label className="explain-label" htmlFor="explain">
                {t.explainLabel}
              </label>
              <div className="explain-box">
                <textarea
                  id="explain"
                  value={explanation}
                  placeholder={t.explainPh}
                  onChange={(e) => setExplanation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void submit()
                    }
                  }}
                  disabled={phase === 'judging'}
                />
              </div>
              <div className="explain-actions">
                <button className="sticker yellow" type="submit" disabled={phase === 'judging' || !explanation.trim()}>
                  {phase === 'judging' ? t.thinking : t.send}
                </button>
                <MicButton lang={lang} onText={(s) => setExplanation((p) => (p ? p + ' ' : '') + s)} labels={[t.mic, t.micStop]} />
              </div>
            </motion.form>
          )}
          {phase === 'done' && (
            <div className="done-row">
              <motion.div
                className="stamp"
                initial={reduce ? false : { scale: 1.5, opacity: 0, rotate: -4 }}
                animate={{ scale: 1, opacity: 0.92, rotate: -4 }}
                transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              >
                {t.skillStamp[skill]}
              </motion.div>
              <button className="sticker blue" onClick={onNext} autoFocus>
                {nextLabel}
                <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true">
                  <path d="M2 7 H 19 M13 2 L 19 7 L 13 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <div className="margin-note" ref={noteEl}>
          {t.praise(name || t.nameFallback)}
        </div>
        </div>
        {stamp && <span className="sr-only">{t.skillStamp[skill]}</span>}
        <div className="page-num">{pages[1]}</div>
      </div>
    </>
  )
}
