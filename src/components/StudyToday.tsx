import { useState } from 'react'
import { addDays, toDay } from '../lib/dates'
import type { Member, StudyLog } from '../lib/types'

interface Props {
  me: Member
  logs: StudyLog[]
  streak: number
  onLog: (minutes: number) => Promise<void>
  onUnlog: () => Promise<void>
}

const PRESETS = [30, 60, 120, 180]

export function StudyToday({ me, logs, streak, onLog, onUnlog }: Props) {
  const today = toDay()
  const todayLog = logs.find((l) => l.member_id === me.id && l.day === today)
  const studiedYesterday = logs.some((l) => l.member_id === me.id && l.day === addDays(today, -1))
  const [custom, setCustom] = useState('')

  const atRisk = !todayLog && streak > 0 && studiedYesterday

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
        {todayLog ? (
          <>
            <p>
              ✅ Oggi hai studiato <b>{formatMinutes(todayLog.minutes)}</b>
            </p>
            <div className="chips">
              {PRESETS.map((m) => (
                <button
                  key={m}
                  className={`chip ${todayLog.minutes === m ? 'active' : ''}`}
                  onClick={() => onLog(m)}
                >
                  {formatMinutes(m)}
                </button>
              ))}
              <button className="chip ghost" onClick={onUnlog}>
                Annulla
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              {atRisk ? '⚠️ Studia oggi per non perdere la streak!' : 'Hai studiato oggi?'}
            </p>
            <div className="chips">
              {PRESETS.map((m) => (
                <button key={m} className="chip" onClick={() => onLog(m)}>
                  {formatMinutes(m)}
                </button>
              ))}
              <form
                className="custom-min"
                onSubmit={(e) => {
                  e.preventDefault()
                  const n = parseInt(custom, 10)
                  if (n > 0) {
                    onLog(n)
                    setCustom('')
                  }
                }}
              >
                <input
                  inputMode="numeric"
                  placeholder="min"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
                />
                <button className="chip" disabled={!custom}>
                  +
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h ${r}m` : `${h}h`
}
