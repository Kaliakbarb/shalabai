import { useEffect, useRef, useState } from 'react'
import { LINES, type Lang, type Task, type Skill } from '../content/tasks'
import { DICT } from '../i18n'
import { speak, stopSpeech } from '../lib/audio'
import { postJson } from '../lib/net'
import { generateOffline } from '../offline-brain/generate'
import Shalabai, { type Emotion } from './Shalabai'
import TaskSpread from './TaskSpread'
import { Bubble } from './bits'

const SAMPLE: Record<Lang, string> = {
  ru: 'Городская библиотека работает со вторника по субботу с 10:00 до 19:00. В воскресенье библиотека открыта до 16:00, понедельник — выходной. Читатели младше 14 лет могут взять домой не больше трёх книг. Взрослые читатели берут до пяти книг. Книги выдаются на 14 дней. Срок можно продлить один раз по телефону. Новые журналы домой не выдаются, их читают в зале.',
  kk: 'Қалалық кітапхана сейсенбіден сенбіге дейін 10:00-ден 19:00-ге дейін жұмыс істейді. Жексенбіде кітапхана 16:00-ге дейін ашық, дүйсенбі — демалыс күні. 14 жасқа толмаған оқырмандар үйге үш кітаптан артық ала алмайды. Ересек оқырмандар бес кітапқа дейін алады. Кітаптар 14 күнге беріледі. Мерзімді телефон арқылы бір рет ұзартуға болады. Жаңа журналдар үйге берілмейді, оларды залда оқиды.',
}

export default function OwnText({ lang, name, online, llm }: { lang: Lang; name: string; online: boolean; llm: boolean }) {
  const t = DICT[lang]
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [task, setTask] = useState<(Task & { skill: Skill }) | null>(null)
  const [byBrain, setByBrain] = useState(false)
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const [bubble, setBubble] = useState<string | null>(null)
  const sway = useRef<number>(0)
  useEffect(() => () => stopSpeech(), [])

  const offline = () => {
    const r = generateOffline(text, lang)
    if (r.ok) {
      setTask(r.task)
      setByBrain(true)
    } else {
      setErr(r.reason)
      setEmotion('oops')
      setBubble(r.reason)
    }
  }

  const go = async () => {
    setErr(null)
    if (text.trim().length < 40) return setErr(t.ownShort)
    setBusy(true)
    setEmotion('think')
    setBubble(LINES[lang].reading)
    void speak(lang, LINES[lang].reading, 'reading', { live: false })
    try {
      if (!navigator.onLine || !online || !llm) {
        // no AI: the offline brain makes the task right here
        await new Promise((r) => setTimeout(r, 900))
        stopSpeech()
        offline()
        return
      }
      const r = await postJson<{ task: Task & { skill: Skill } }>('/api/generate', { lang, text }, 30000)
      stopSpeech()
      setTask(r.task)
      setByBrain(false)
    } catch {
      stopSpeech()
      offline()
    } finally {
      setBusy(false)
      clearInterval(sway.current)
    }
  }

  if (task)
    return (
      <TaskSpread
        lang={lang}
        name={name}
        task={task}
        skill={task.skill}
        number="★"
        pages={[12, 13]}
        onSolved={() => {}}
        judgedNote={byBrain ? t.ownByBrain : undefined}
        onNext={() => {
          setTask(null)
          setEmotion('idle')
          setBubble(null)
        }}
        nextLabel={t.ownGo}
      />
    )

  return (
    <>
      <div className="notebook">
      <span className="staple" style={{ top: '18%' }} aria-hidden="true" />
      <span className="staple" style={{ top: '76%' }} aria-hidden="true" />
      <div className="page left">
        <h2 className="page-title">{t.ownTitle}</h2>
        <p className="lead">{t.ownLead}</p>
        <textarea className="own-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.ownPh} aria-label={t.ownTitle} disabled={busy} />
        <div className="explain-actions" style={{ marginTop: 16 }}>
          <button className="sticker yellow" onClick={go} disabled={busy || !text.trim()}>
            {t.ownGo}
          </button>
          <button className="phrase-btn" onClick={() => setText(SAMPLE[lang])} disabled={busy}>
            {t.ownSample}
            <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
              <path d="M1 5 C 20 2, 40 7, 60 4 S 90 3, 99 5" fill="none" stroke="var(--red)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          </button>
        </div>
        {err && (
          <p className="note-red" role="status" style={{ marginTop: 18 }}>
            {err}
          </p>
        )}
        <div className="page-num">12</div>
      </div>
      <div className="page right">
        <p className="classwork">{t.classwork}</p>
        {!llm && !err && <p className="note-pencil" style={{ marginTop: 20 }}>{t.ownBrain}</p>}
        <div className="page-num">13</div>
      </div>
      </div>
      <aside className="seat" aria-label="Шалабай">
        <Bubble text={bubble} />
        <div className="seat-figure">
          <Shalabai emotion={emotion} size="100%" />
        </div>
      </aside>
    </>
  )
}
