import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LINES, type Lang, type Skill, type Task } from '../content/tasks'
import { DICT, todayLabel } from '../i18n'
import { speak, stopSpeech } from '../lib/audio'
import { judge, type Verdict } from '../lib/judge'
import { heatMap, modelReady, onModelReady } from '../lib/ml'
import { sfx } from '../lib/sfx'
import { useAul } from '../lib/aul'
import { useHealth } from '../lib/net'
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
import { DeskPen, StickyNote } from './DeskObjects'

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
  clipPrefix?: string
  pages: [number, number]
  onSolved: (o: TaskOutcome) => void
  onNext: () => void
  nextLabel: string
  leftRef?: React.RefObject<HTMLDivElement | null>
  rightRef?: React.RefObject<HTMLDivElement | null>
  /** reported up so the desk (judge note) can react */
  onJudged?: (v: Verdict) => void
  /** small pencil note under the title (e.g. who made this task) */
  judgedNote?: string
}

type Phase = 'answer' | 'find' | 'explain' | 'judging' | 'final' | 'done'

const heatColor = (v: number) => {
  const c0 = [29, 59, 179]
  const c1 = [233, 104, 30]
  const c = c0.map((a, i) => Math.round(a + (c1[i] - a) * v))
  return `rgba(${c[0]},${c[1]},${c[2]},${(0.08 + v * 0.26).toFixed(3)})`
}

const isMobile = () => window.matchMedia('(max-width: 900px)').matches
const scrollToEl = (el: Element | null) => {
  if (el && isMobile()) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
}

/** the child's words, the convincing ones underlined by the red pen */
function Said({ text, matched }: { text: string; matched: string[] }) {
  const reduce = useReducedMotion()
  const parts: { s: string; hit: boolean }[] = []
  const low = text.toLowerCase()
  const marks: [number, number][] = []
  for (const m of matched) {
    const i = low.indexOf(m.toLowerCase())
    if (i >= 0 && !marks.some(([a, b]) => i < b && i + m.length > a)) marks.push([i, i + m.length])
  }
  marks.sort((a, b) => a[0] - b[0])
  let cur = 0
  for (const [a, b] of marks) {
    if (a > cur) parts.push({ s: text.slice(cur, a), hit: false })
    parts.push({ s: text.slice(a, b), hit: true })
    cur = b
  }
  if (cur < text.length) parts.push({ s: text.slice(cur), hit: false })
  let k = 0
  return (
    <p className="said">
      «
      {parts.map((p, i) =>
        p.hit ? (
          <span className="hit" key={i}>
            {p.s}
            <svg viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true">
              <motion.path
                d="M1 5 C 18 1, 34 8, 52 4 S 86 2, 99 6"
                fill="none"
                stroke="#D92B21"
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.35, delay: 0.15 + 0.25 * k++ }}
              />
            </svg>
          </span>
        ) : (
          <span key={i}>{p.s}</span>
        ),
      )}
      »
    </p>
  )
}

export default function TaskSpread(props: Props) {
  const { lang, name, task, skill, number, clipPrefix, pages, onSolved, onNext, nextLabel, onJudged } = props
  const t = DICT[lang]
  const reduce = useReducedMotion()
  const aul = useAul()
  const health = useHealth()
  const [phase, setPhase] = useState<Phase>('answer')
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const [bubble, setBubble] = useState<string | null>(null)
  const [shown, setShown] = useState(0)
  const [marker, setMarker] = useState(false)
  const [heat, setHeat] = useState<number[] | null>(null)
  const [shake, setShake] = useState<number | null>(null)
  const [explanation, setExplanation] = useState('')
  const [last, setLast] = useState<{ text: string; v: Verdict } | null>(null)
  const [hint, setHint] = useState<string | null>(null)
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
  const g2El = useRef<HTMLDivElement>(null)
  const g5El = useRef<HTMLDivElement>(null)
  const noteEl = useRef<HTMLDivElement>(null)
  const actionEl = useRef<HTMLDivElement>(null)
  const inkEl = useRef<HTMLDivElement>(null)
  const micAllowed = !aul && health.online

  const clip = (f: 'shalabai' | 'argue' | 'hint' | 'concede') => (clipPrefix ? `${clipPrefix}.${f}` : undefined)

  const say = useCallback(
    async (text: string, clipId?: string, live = true) => {
      setBubble(text)
      const sp = await speak(lang, text, clipId, { live })
      await sp.ended
    },
    [lang],
  )

  /* --- Shalabai answers: voice + blue handwriting in sync --- */
  useEffect(() => {
    alive.current = true
    // a per-run flag: StrictMode runs effects twice, and a stale run must never touch the phase
    let live = true
    let typer = 0
    ;(async () => {
      await wait(450)
      if (!live) return
      setEmotion('smug')
      setMarker(true)
      const sp = await speak(lang, task.shalabai, clip('shalabai'), { live: !clipPrefix })
      if (!live) return
      const total = task.shalabai.length
      const ms = Math.max(800, sp.duration * 1000 * 0.9)
      const t0 = performance.now()
      typer = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms)
        setShown(Math.ceil(total * k))
        if (k >= 1) clearInterval(typer)
      }, 40)
      await sp.ended
      if (!live) return
      setShown(total)
      setPhase((ph) => (ph === 'answer' ? 'find' : ph))
      void sfx('lift')
    })()
    return () => {
      live = false
      alive.current = false
      clearInterval(typer)
      stopSpeech()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task])

  /* --- hot / cold (embeddings, or distance to the evidence as fallback) --- */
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
    return onModelReady(() => void computeHeat())
  }, [heat, computeHeat])

  /* --- the child points at a line --- */
  const pick = async (i: number) => {
    if (phase !== 'find') return
    if (task.evidence.includes(i)) {
      setPhase('explain')
      setHeat(null)
      const st = makeStage(leftPage.current!)
      void sfx('scratch', { maxMs: 450 })
      void penStroke(st, roughEllipse(st, lineEls.current[i]!.getBoundingClientRect()), 400, { follow: false, width: 2.6 })
      setEmotion('argue')
      const rs = makeStage(inkEl.current!)
      showPen(rs, true)
      await penStroke(rs, glyphIn(rs, g2El.current!.getBoundingClientRect(), GLYPH_2), 460, { width: 3.4, moveMs: 220 })
      void penMove(rs, rs.root.clientWidth + 60, 120, 320).then(() => showPen(rs, false))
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

  /* --- explanation → judge (LLM online, offline brain otherwise) --- */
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
    setLast({ text: ex, v })
    setExplanation('')
    onJudged?.(v)
    if (v.verdict === 'convinced') return finale(v)
    setPhase('explain')
    setEmotion(v.intent === 'rude' || v.intent === 'agrees' ? 'smug' : v.verdict === 'almost' ? 'think' : 'argue')
    if (attempts.current % 2 === 0 && v.verdict === 'not') {
      setHint(task.hint)
      await say(task.hint, clip('hint'), !clipPrefix)
    } else await say(v.reply || task.argue, v.clip, v.source === 'llm')
  }

  /* --- the red pen finale, ~2.5 s: strike, rewrite, 2 → 5, stamp --- */
  const finale = async (v: Verdict) => {
    setPhase('final')
    setHint(null)
    setEmotion('oops')
    if (v.source === 'llm' && v.reply) void say(v.reply, undefined, true)
    else {
      // «Ты сказал "суббота" и "8:45". Убедил!» for a beat, then the voiced concession
      if (v.reply) setBubble(v.reply)
      void wait(v.reply ? 1300 : 0).then(() => {
        if (alive.current) void say(task.concede, clip('concede'), !clipPrefix)
      })
    }
    const st = makeStage(inkEl.current!)
    scrollToEl(answerEl.current)
    showPen(st, true)
    await wait(isMobile() ? 450 : 120)
    void sfx('scratch', { maxMs: 650 })
    await strikeThrough(st, answerEl.current!, 90, 0.32, 110)
    await writeText(st, correctionEl.current!, 26, 140)
    await penStroke(st, glyphIn(st, g2El.current!.getBoundingClientRect(), GLYPH_SLASH, 0.9), 150, { width: 3.4, moveMs: 120 })
    const g5 = g5El.current!.getBoundingClientRect()
    await penStroke(st, glyphIn(st, g5, GLYPH_5_BODY, 1.15), 300, { width: 4.6, moveMs: 100 })
    await penStroke(st, glyphIn(st, g5, GLYPH_5_FLAG, 1.15), 110, { width: 4.6, moveMs: 60 })
    if (!alive.current) return
    setStamp(true)
    setEmotion('happy')
    setPhase('done')
    void sfx('stamp')
    onSolved({ wrongClicks: wrong.current, attempts: attempts.current })
    await writeText(st, noteEl.current!, 20, 120)
    await penMove(st, st.root.clientWidth + 70, st.root.clientHeight - 40, 300)
    showPen(st, false)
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
  const judgedBy = last ? (last.v.source === 'llm' ? t.judgedAi : t.judgedBrain) : null

  return (
    <>
      <StampFilter />
      <div className="notebook">
        <span className="staple" style={{ top: '18%' }} aria-hidden="true" />
        <span className="staple" style={{ top: '76%' }} aria-hidden="true" />
        <div className="page left" ref={leftPage}>
          <div className="task-head">
            <div className="task-num" aria-label={`${t.taskWord} ${number}`}>
              <HandCircle />
              <span>{number}</span>
            </div>
            <h1 className="task-title">{task.title}</h1>
          </div>
          {props.judgedNote && <div className="judged-by" style={{ marginTop: -8, marginBottom: 6 }}>{props.judgedNote}</div>}
          <ol className={`sentences${findable ? ' pickable' : ''}`}>
            {task.sentences.map((s, i) => (
              <li
                key={i}
                ref={(el) => {
                  lineEls.current[i] = el
                }}
                className={`sentence${shake === i ? ' shake' : ''}`}
                style={heat ? { backgroundColor: heatColor(heat[i]) } : undefined}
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
          <div className="margin-date">{todayLabel(lang)}</div>
          <p className="classwork">{t.classwork}</p>
          <div className="ink-stage" ref={inkEl}>
            <div className="answer-row">
              <div>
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
              <div className="grade" aria-hidden="true">
                <svg className="grade-ring" viewBox="0 0 70 70">
                  <path d="M35 5 C 52 4, 65 17, 65 35 C 65 52, 52 65, 35 65 C 17 65, 5 52, 6 34 C 7 18, 19 7, 37 6" fill="none" stroke="#D92B21" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
                <div className="g2" ref={g2El} />
                <div className="g5" ref={g5El} />
              </div>
            </div>

            <div className="action" ref={actionEl}>
              {findable && (
                <StickyNote rotate={-2.5}>
                  {t.findLine}
                  <small>{t.findLineSub}</small>
                </StickyNote>
              )}
              {last && phase !== 'answer' && phase !== 'find' && (
                <div>
                  <Said text={last.text} matched={last.v.matched} />
                  {judgedBy && <div className="judged-by">{judgedBy}</div>}
                </div>
              )}
              {hint && (phase === 'explain' || phase === 'judging') && <StickyNote rotate={2}>{hint}</StickyNote>}
              {(phase === 'explain' || phase === 'judging') && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void submit()
                  }}
                >
                  <div className="explain-box">
                    <label className="sr-only" htmlFor="explain">
                      {t.explainLabel}
                    </label>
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
                  <div className="explain-actions" style={{ marginTop: 10 }}>
                    <button className="sticker yellow" type="submit" disabled={phase === 'judging' || !explanation.trim()}>
                      {phase === 'judging' ? t.thinking : t.send}
                    </button>
                    {micAllowed && <MicButton lang={lang} onText={(s) => setExplanation((p) => (p ? p + ' ' : '') + s)} labels={[t.mic, t.micStop]} />}
                  </div>
                </form>
              )}
              {phase === 'done' && (
                <div className="done-row">
                  <motion.div
                    className="stamp"
                    initial={reduce ? false : { y: -60, scale: 1.25, opacity: 0, rotate: -9 }}
                    animate={{ y: [null, 4, 0], scale: [null, 0.96, 1], opacity: 0.92, rotate: -4 }}
                    transition={{ duration: 0.32, times: [0, 0.7, 1], ease: 'easeOut' }}
                  >
                    {t.skillStamp[skill]}
                  </motion.div>
                  <button className="sticker blue" onClick={onNext}>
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
      </div>

      <aside className="seat" aria-label="Шалабай">
        <Bubble text={bubble} />
        <div className="seat-figure">
          <Shalabai emotion={emotion} size="100%" />
        </div>
        <DeskPen lifted={findable} />
      </aside>
    </>
  )
}
