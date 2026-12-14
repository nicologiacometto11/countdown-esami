import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { addDays, bestStreak, parseDay, toDay, weekStart } from '../lib/dates'
import { capMinutes } from '../lib/study'
import type { StudyLog } from '../lib/types'
import { useScrollLock } from '../lib/useScrollLock'
import { useSwipeClose } from '../lib/useSwipeClose'
import { formatMinutes } from './StudyToday'

/** quanto è acceso il quadratino: fino a 1h, 3h, 5h, oltre */
const level = (m: number) => (m <= 0 ? 0 : m <= 60 ? 1 : m <= 180 ? 2 : m <= 300 ? 3 : 4)

const format = (day: string, options: Intl.DateTimeFormatOptions) => parseDay(day).toLocaleDateString('it-IT', options)

/** tutti i giorni da `from` che cominciano per `prefix` ("2026" o "2026-12") */
function daysOf(prefix: string, from: string) {
  const days: string[] = []
  for (let d = from; d.startsWith(prefix); d = addDays(d, 1)) days.push(d)
  return days
}

/** quanti quadratini vuoti prima del primo giorno: le settimane cominciano di lunedì */
const blanks = (first: string) => (parseDay(first).getDay() + 6) % 7

/** Il pulsante in "Oggi" che apre il calendario dei miei giorni di studio. */
export function StudyHistory({ logs, color }: { logs: StudyLog[]; color: string }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      <button className="progress history-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="history-title">📅 I tuoi giorni di studio</span>
        <span className="progress-more" aria-hidden="true">
          Apri ›
        </span>
      </button>
      {open && <Sheet logs={logs} color={color} onClose={close} />}
    </>
  )
}

function Sheet({ logs, color, onClose }: { logs: StudyLog[]; color: string; onClose: () => void }) {
  useScrollLock(true)
  const sheet = useSwipeClose<HTMLDivElement>(onClose)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const today = toDay()
  const minutes = new Map(logs.filter((l) => l.minutes > 0).map((l) => [l.day, capMinutes(l.minutes)]))
  const first = [...minutes.keys()].sort()[0] ?? today

  const [view, setView] = useState<'mese' | 'anno'>('mese')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [picked, setPicked] = useState<string | null>(null)

  const prefix = view === 'mese' ? month : month.slice(0, 4)
  const days = daysOf(prefix, view === 'mese' ? `${month}-01` : `${prefix}-01-01`)
  const studied = days.filter((d) => minutes.has(d))
  const total = studied.reduce((sum, d) => sum + minutes.get(d)!, 0)
  const best = bestStreak(new Set(studied))

  const move = (by: number) => {
    const [y, m] = month.split('-').map(Number)
    const next = view === 'mese' ? new Date(y, m - 1 + by, 1) : new Date(y + by, m - 1, 1)
    const value = toDay(next).slice(0, 7)
    // si resta tra il primo giorno segnato e oggi
    setMonth(value > today.slice(0, 7) ? today.slice(0, 7) : value < first.slice(0, 7) ? first.slice(0, 7) : value)
    setPicked(null)
  }

  // La vista anno si apre sulle settimane recenti, non su gennaio
  const year = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = year.current
    if (!el) return
    const at = el.querySelector<HTMLElement>('[aria-current="date"]')
    el.scrollLeft = at ? at.offsetLeft - el.clientWidth * 0.7 : 0
  }, [view, prefix])

  const cell = (d: string) => (
    <button
      key={d}
      className={`heat l${level(minutes.get(d) ?? 0)}`}
      aria-label={`${format(d, { day: 'numeric', month: 'short', year: 'numeric' })}: ${minutes.has(d) ? formatMinutes(minutes.get(d)!) : 'niente'}`}
      aria-current={d === today ? 'date' : undefined}
      aria-pressed={d === picked}
      disabled={d > today}
      onClick={() => setPicked(d)}
    >
      {view === 'mese' && Number(d.slice(8))}
    </button>
  )
  const empty = [...Array(blanks(days[0]))].map((_, i) => <span key={`blank-${i}`} />)

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className="sheet card history" role="dialog" aria-modal="true" aria-label="I tuoi giorni di studio" style={{ '--c': color } as React.CSSProperties}>
        <div className="grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h3>Il tuo studio</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="chips history-views">
          {(['mese', 'anno'] as const).map((v) => (
            <button key={v} className={`chip ${view === v ? 'active' : ''}`} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === 'mese' ? 'Mese' : 'Anno'}
            </button>
          ))}
        </div>

        <div className="history-nav">
          <button aria-label="Prima" disabled={prefix <= first.slice(0, prefix.length)} onClick={() => move(-1)}>
            ‹
          </button>
          <b>{view === 'mese' ? format(`${month}-01`, { month: 'long', year: 'numeric' }) : prefix}</b>
          <button aria-label="Dopo" disabled={prefix >= today.slice(0, prefix.length)} onClick={() => move(1)}>
            ›
          </button>
        </div>

        <div className="totals">
          <div>
            <b>{studied.length}</b>
            <span>{studied.length === 1 ? 'giorno' : 'giorni'}</span>
          </div>
          <div>
            <b>{formatMinutes(total)}</b>
            <span>in tutto</span>
          </div>
          <div>
            <b>{best}</b>
            <span>serie migliore</span>
          </div>
        </div>

        {view === 'mese' ? (
          <div className="month-grid">
            {[...'LMMGVSD'].map((d, i) => (
              <span key={i} className="weekday" aria-hidden="true">
                {d}
              </span>
            ))}
            {empty}
            {days.map(cell)}
          </div>
        ) : (
          <div className="year-scroll" ref={year}>
            <div className="year-months" aria-hidden="true">
              {days
                .filter((d) => d.endsWith('-01'))
                .map((d) => (
                  // la colonna è la settimana in cui cade il primo del mese
                  <span key={d} style={{ gridColumnStart: Math.round((parseDay(weekStart(d)).getTime() - parseDay(weekStart(days[0])).getTime()) / 6048e5) + 1 }}>
                    {format(d, { month: 'short' })}
                  </span>
                ))}
            </div>
            <div className="year-grid">
              {empty}
              {days.map(cell)}
            </div>
          </div>
        )}

        <p className="history-day" role="status">
          {picked
            ? `${format(picked, { weekday: 'long', day: 'numeric', month: 'long' })}: ${minutes.has(picked) ? formatMinutes(minutes.get(picked)!) : 'niente studio'}`
            : 'Tocca un giorno per vedere quanto hai studiato'}
        </p>
      </div>
    </div>
  )
}
