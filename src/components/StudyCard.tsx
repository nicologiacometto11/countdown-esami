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
  /** il timer è partito (istante d'inizio) o si è fermato (null): per farlo sapere agli altri */
  onStudying?: (since: number | null) => Promise<void>
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

/** Serie, settimana e timer. Il timer salva solo l'ora d'inizio: va avanti anche ad app chiusa. */
export function StudyCard(props: Props) {
  const { me, logs, streak, onLog, onStudying } = props
  const key = `countdown-esami:timer:${me.id}`
  const [start, setStart] = useState(() => Number(localStorage.getItem(key)) || null)
  const [now, setNow] = useState(Date.now)
  // Ora di "Ho finito": il timer resta fermo lì finché il tempo non è confermato e salvato
  const [end, setEnd] = useState(() => Number(localStorage.getItem(`${key}:end`)) || null)
  // Tempo corretto a mano, se quello del timer non è vero
  const [fix, setFix] = useState<{ h: string; m: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [manual, setManual] = useState(false)

  // Gli amici vedono che sto studiando finché il timer va. Il segno ":shared" resta se togliere
  // non riesce (senza rete): si riprova alla prossima apertura
  const running = start && !end ? start : null
  useEffect(() => {
    if (!onStudying) return
    const shared = `${key}:shared`
    if (running) {
      localStorage.setItem(shared, 'si')
      onStudying(running).catch(() => {})
    } else if (localStorage.getItem(shared)) {
      onStudying(null).then(() => localStorage.removeItem(shared)).catch(() => {})
    }
    // onStudying cambia a ogni render: conta solo quando il timer parte o si ferma
  }, [running, key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!start || end) return
    setNow(Date.now())
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [start, end])

  const today = toDay()
  const minutesOf = (day: string) => capMinutes(logs.find((l) => l.member_id === me.id && l.day === day)?.minutes ?? 0)
  // la serie si perde a mezzanotte: lo si dice subito, senza dover aprire "Segna a mano"
  const atRisk = !minutesOf(today) && streak > 0 && minutesOf(addDays(today, -1)) > 0
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i))
  const weekTotal = week.reduce((sum, d) => sum + minutesOf(d), 0)

  const begin = () => {
    const at = Date.now()
    localStorage.setItem(key, String(at))
    setStart(at)
  }

  const timed = start ? Math.round(((end ?? now) - start) / 60_000) : 0
  const chosen = fix ? (Number(fix.h) || 0) * 60 + (Number(fix.m) || 0) : timed

  const clear = () => {
    localStorage.removeItem(key)
    localStorage.removeItem(`${key}:end`)
    setStart(null)
    setEnd(null)
    setFix(null)
    setFailed(false)
  }

  const finish = () => {
    const at = Date.now()
    // meno di un minuto: niente da confermare
    if (Math.round((at - start!) / 60_000) === 0) return clear()
    localStorage.setItem(`${key}:end`, String(at))
    setEnd(at)
  }

  const resume = () => {
    localStorage.removeItem(`${key}:end`)
    setEnd(null)
    setFix(null)
    setFailed(false)
  }

  const save = async () => {
    // conta per il giorno in cui si è cominciato
    const day = toDay(new Date(start!))
    setBusy(true)
    const saved = await onLog(day, capMinutes(minutesOf(day) + chosen))
    setBusy(false)
    if (saved === false) setFailed(true)
    else clear()
  }

  const field = (label: string, name: 'h' | 'm', max: number) => (
    <label className="small">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={fix![name]}
        onChange={(e) => setFix({ ...fix!, [name]: e.target.value })}
      />
    </label>
  )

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
          {!end ? (
            <button className="primary full" onClick={finish}>
              ■ Ho finito
            </button>
          ) : (
            <div className="confirm">
              {fix ? (
                <>
                  <p>Quanto hai studiato davvero?</p>
                  <div className="confirm-fields">
                    {field('Ore', 'h', 18)}
                    {field('Minuti', 'm', 59)}
                  </div>
                </>
              ) : (
                <p>Hai studiato davvero {formatMinutes(timed)}?</p>
              )}
              <button className="primary full" disabled={busy || chosen <= 0} onClick={save}>
                {failed ? 'Riprova a salvare' : fix ? 'Segna' : 'Sì, segna'}
              </button>
              <div className="chips">
                {!fix && (
                  <button className="chip" disabled={busy} onClick={() => setFix({ h: String(Math.floor(timed / 60)), m: String(timed % 60) })}>
                    No, correggo
                  </button>
                )}
                <button className="chip ghost" disabled={busy} onClick={resume}>
                  Torna al timer
                </button>
              </div>
            </div>
          )}
          <button className="link muted small" disabled={busy} onClick={clear}>
            Annulla senza segnare
          </button>
        </>
      ) : (
        <>
          <button className="primary full" onClick={begin}>
            ▶ Inizia a studiare
          </button>
          <div className="focus-foot">
            {atRisk ? (
              <span className="small risk">
                ⚠️ Studia oggi per non perdere la serie di {streak} {streak === 1 ? 'giorno' : 'giorni'}
              </span>
            ) : (
              <span className="small">{minutesOf(today) ? `✅ Oggi ${formatMinutes(minutesOf(today))}` : 'Oggi ancora niente'}</span>
            )}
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
