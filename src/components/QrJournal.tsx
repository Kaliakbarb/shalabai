/**
 * QR class journal: the pupil's diary turns into a QR (lz-string-compressed progress);
 * the teacher scans it in the journal with the camera — works without internet, no server.
 */
import { useEffect, useRef, useState } from 'react'
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { TASKS, type Lang, type Skill } from '../content/tasks'
import { DICT } from '../i18n'
import { loadProgress, quality } from '../lib/progress'
import { addStudent, type ClassStudent } from '../lib/classbook'

interface Payload {
  v: 1
  n: string
  m: Partial<Record<Skill, number>>
  a: number
}

const grade = (q: number) => (q >= 0.99 ? 5 : q >= 0.6 ? 4 : q > 0 ? 3 : 2)

export function progressPayload(name: string): string {
  const p = loadProgress()
  const best = (sk: Skill) => {
    const solved = TASKS.filter((t) => t.skill === sk && p[t.id]?.done)
    if (!solved.length) return 2
    return grade(solved.reduce((s, t) => s + quality(p[t.id]), 0) / solved.length)
  }
  const data: Payload = {
    v: 1,
    n: name || '—',
    m: { locate: best('locate'), integrate: best('integrate'), evaluate: best('evaluate') },
    a: Object.values(p).reduce((s, r) => s + r.attempts, 0),
  }
  return 'SHB1:' + compressToEncodedURIComponent(JSON.stringify(data))
}

export function parsePayload(s: string): ClassStudent | null {
  if (!s.startsWith('SHB1:')) return null
  try {
    const d = JSON.parse(decompressFromEncodedURIComponent(s.slice(5)) || '') as Payload
    if (d.v !== 1 || typeof d.n !== 'string') return null
    return { name: d.n.slice(0, 40), marks: d.m || {}, attempts: d.a }
  } catch {
    return null
  }
}

function Sheet({ children, onClose, label, closeLabel }: { children: React.ReactNode; onClose: () => void; label: string; closeLabel: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {children}
        <button className="sticker" onClick={onClose} autoFocus>
          {closeLabel}
        </button>
      </div>
    </div>
  )
}

export function GiveQr({ lang, name }: { lang: Lang; name: string }) {
  const t = DICT[lang]
  const [open, setOpen] = useState(false)
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    void import('qrcode').then((QR) => QR.toDataURL(progressPayload(name), { margin: 1, width: 320, color: { dark: '#14203F', light: '#FDFDFB' } }).then(setSrc))
  }, [open, name])
  return (
    <>
      <button className="sticker yellow" onClick={() => setOpen(true)}>
        {t.qrGive}
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)} label={t.qrGive} closeLabel={t.close}>
          <p className="note-pencil">{t.qrHint}</p>
          {src ? <img className="qr" src={src} alt="QR" width={280} height={280} /> : <div className="qr" />}
          <p className="signature">{name || t.nameFallback}</p>
        </Sheet>
      )}
    </>
  )
}

export function ScanQr({ lang, onAdded }: { lang: Lang; onAdded: () => void }) {
  const t = DICT[lang]
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    let stop: (() => Promise<void>) | null = null
    let done = false
    ;(async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        const q = new Html5Qrcode('qr-reader')
        stop = () => q.stop().catch(() => {})
        await q.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: 240 },
          (text) => {
            if (done) return
            const s = parsePayload(text)
            if (!s) return setMsg(t.qrFail)
            done = true
            addStudent(s)
            setMsg(t.qrDone(s.name))
            onAdded()
            void stop?.()
          },
          () => {},
        )
      } catch {
        setMsg(t.qrNoCam)
      }
    })()
    return () => {
      void stop?.()
    }
  }, [open, t, onAdded])
  return (
    <>
      <button className="sticker" onClick={() => (setMsg(null), setOpen(true))}>
        {t.qrScan}
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)} label={t.qrScan} closeLabel={t.close}>
          <p className="note-pencil">{t.qrScanning}</p>
          <div id="qr-reader" ref={box} className="qr-reader" />
          {msg && <p className="note-red">{msg}</p>}
        </Sheet>
      )}
    </>
  )
}
