import { useEffect, useState } from 'react'
import { addDays, formatDate, toDay, weekStart } from '../lib/dates'
import { capMinutes } from '../lib/study'
import type { Member, StudyLog } from '../lib/types'
import { formatMinutes, StudyToday } from './StudyToday'

interface Props {
  me: Member
  logs: StudyLog[]
  streak: number
  /** false = non salvato */
  onLog: (day: string, minutes: number) => Promise<boolean | void>
  onUnlog: (day: string) => Promise<unknown>
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

/** Serie, settimana e timer. Il timer salva solo l'ora d'inizio: va avanti anche ad app chiusa. */
export function StudyCard(props: Props) {
  const { me, logs, streak, onLog } = props
  const key = `countdown-esami:timer:${me.id}`
  const [start, setStart] = useState(() => Number(localStorage.getItem(key)) || null)
  const [now, setNow] = useState(Date.now)
  // Ora di "Ho finito" se il salvataggio è fallito: il timer resta fermo lì
  const [end, setEnd] = useState(() => Number(localStorage.getItem(`${key}:end`)) || null)
  const [busy, setBusy] = useState(false)
  const [manual, setManual] = useState(false)

  useEffect(() => {
    if (!start || end) return
    setNow(Date.now())
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [start, end])

  const today = toDay()
  const minutesOf = (day: string) => capMinutes(logs.find((l) => l.member_id === me.id && l.day === day)?.minutes ?? 0)
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i))
  const weekTotal = week.reduce((sum, d) => sum + minutesOf(d), 0)

  const begin = () => {
    const at = Date.now()
    localStorage.setItem(key, String(at))
    setStart(at)
  }

  const stop = async (keep: boolean) => {
    const stopped = end ?? Date.now()
    const minutes = Math.round((stopped - start!) / 60_000)
    // conta per il giorno in cui si è cominciato
    const day = toDay(new Date(start!))
    if (keep && minutes > 0) {
      setBusy(true)
      const saved = await onLog(day, capMinutes(minutesOf(day) + minutes))
      setBusy(false)
      if (saved === false) {
        localStorage.setItem(`${key}:end`, String(stopped))
        setEnd(stopped)
        return
      }
    }
    localStorage.removeItem(key)
    localStorage.removeItem(`${key}:end`)
    setEnd(null)
    setStart(null)
  }

  return (
    <section className="card focus">
      <div className="focus-head">
        <span className="focus-streak">
          <span className={`flame ${streak > 0 ? 'on' : ''}`}>🔥</span> <b>{streak}</b>{' '}
          {streak === 1 ? 'giorno di fila' : 'giorni di fila'}
        </span>
        <span className="muted small">{formatMinutes(weekTotal)} da lunedì</span>
      </div>

      <div className="week" style={{ '--c': me.color } as React.CSSProperties}>
        {week.map((d, i) => (
          <span key={d} className={`day ${d === today ? 'today' : ''} ${d > today ? 'future' : ''}`} title={formatDate(d)}>
            <span className={`dot ${minutesOf(d) > 0 ? 'on' : ''}`} />
            {'LMMGVSD'[i]}
          </span>
        ))}
      </div>

      {start ? (
        <>
          <div className="timer" role="timer">
            {clock((end ?? now) - start)}
          </div>
          <button className="primary full" disabled={busy} onClick={() => stop(true)}>
            {end ? 'Riprova a salvare' : '■ Ho finito'}
          </button>
          <button className="link muted small" disabled={busy} onClick={() => stop(false)}>
            Annulla senza segnare
          </button>
        </>
      ) : (
        <>
          <button className="primary full" onClick={begin}>
            ▶ Inizia a studiare
          </button>
          <div className="focus-foot">
            <span className="small">{minutesOf(today) ? `✅ Oggi ${formatMinutes(minutesOf(today))}` : 'Oggi ancora niente'}</span>
            <button className="link muted small" aria-expanded={manual} onClick={() => setManual(!manual)}>
              {manual ? 'Chiudi' : 'Segna a mano'}
            </button>
          </div>
          {manual && (
            <div className="manual">
              <StudyToday {...props} />
            </div>
          )}
        </>
      )}
    </section>
  )
}
