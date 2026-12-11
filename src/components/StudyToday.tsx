import { useState } from 'react'
import { addDays, toDay } from '../lib/dates'
import { MAX_MINUTES, capMinutes, minutesBetween } from '../lib/study'
import type { Member, StudyLog } from '../lib/types'

interface Props {
  me: Member
  logs: StudyLog[]
  streak: number
  onLog: (day: string, minutes: number) => Promise<unknown>
  onUnlog: (day: string) => Promise<unknown>
}

const PRESETS = [30, 60, 120, 180]

export function StudyToday({ me, logs, streak, onLog, onUnlog }: Props) {
  const today = toDay()
  const todayLog = logs.find((l) => l.member_id === me.id && l.day === today)
  const yesterday = addDays(today, -1)
  const yesterdayLog = logs.find((l) => l.member_id === me.id && l.day === yesterday)
  const [editYesterday, setEditYesterday] = useState(false)

  const atRisk = !todayLog && streak > 0 && !!yesterdayLog

  const presets = (day: string, log: StudyLog | undefined) =>
    PRESETS.map((m) => (
      <button key={m} className={`chip ${log?.minutes === m ? 'active' : ''}`} onClick={() => onLog(day, m)}>
        {formatMinutes(m)}
      </button>
    ))

  return (
    <section className="card study-today">
      <div className="streak-big">
        <span className={`flame ${streak > 0 ? 'on' : ''}`}>🔥</span>
        <div>
          <div className="streak-num">{streak}</div>
          <div className="muted small">{streak === 1 ? 'giorno di fila' : 'giorni di fila'}</div>
        </div>
      </div>

      <div className="study-actions">
        {editYesterday ? (
          <>
            <p>
              {yesterdayLog ? (
                <>
                  Ieri hai studiato <b>{formatMinutes(capMinutes(yesterdayLog.minutes))}</b>
                </>
              ) : (
                'Quanto hai studiato ieri?'
              )}
            </p>
            <div className="chips">
              {presets(yesterday, yesterdayLog)}
              <TimeRange already={yesterdayLog?.minutes ?? 0} onSubmit={(m) => onLog(yesterday, m)} />
              {yesterdayLog && (
                <button className="chip ghost" onClick={() => onUnlog(yesterday)}>
                  Togli
                </button>
              )}
            </div>
          </>
        ) : todayLog ? (
          <>
            <p>
              ✅ Oggi hai studiato <b>{formatMinutes(capMinutes(todayLog.minutes))}</b>
            </p>
            <div className="chips">
              {presets(today, todayLog)}
              <button className="chip ghost" onClick={() => onUnlog(today)}>
                Annulla
              </button>
              <TimeRange already={todayLog.minutes} onSubmit={(m) => onLog(today, m)} />
            </div>
          </>
        ) : (
          <>
            <p>
              {atRisk ? '⚠️ Studia oggi per non perdere la streak!' : 'Hai studiato oggi?'}
            </p>
            <div className="chips">
              {presets(today, undefined)}
              <TimeRange already={0} onSubmit={(m) => onLog(today, m)} />
            </div>
          </>
        )}
        <button className="link small muted" onClick={() => setEditYesterday(!editYesterday)}>
          {editYesterday ? '← Torna a oggi' : yesterdayLog ? 'Modifica ieri' : 'Segna ieri'}
        </button>
      </div>
    </section>
  )
}

/** Inizio e fine di una sessione: la durata si somma a quanto già segnato quel giorno. */
function TimeRange({ already, onSubmit }: { already: number; onSubmit: (total: number) => void }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const minutes = minutesBetween(from, to)
  const tooMuch = already + minutes > MAX_MINUTES

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label>
      {label}
      <input type="time" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  )

  return (
    <form
      className="time-range"
      onSubmit={(e) => {
        e.preventDefault()
        if (!minutes || tooMuch) return
        onSubmit(already + minutes)
        setFrom('')
        setTo('')
      }}
    >
      {field('Dalle', from, setFrom)}
      {field('Alle', to, setTo)}
      <button className="chip" disabled={!minutes || tooMuch}>
        Aggiungi
      </button>
      {minutes > 0 && !tooMuch && <span className="small">= {formatMinutes(minutes)}</span>}
      {tooMuch && <span className="error small">Massimo 18 ore al giorno</span>}
    </form>
  )
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h ${r}m` : `${h}h`
}
