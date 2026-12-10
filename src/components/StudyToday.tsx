import { useState } from 'react'
import { addDays, toDay } from '../lib/dates'
import { MAX_MINUTES, capMinutes } from '../lib/study'
import type { Member, StudyLog } from '../lib/types'

interface Props {
  me: Member
  logs: StudyLog[]
  streak: number
  onLog: (day: string, minutes: number) => Promise<void>
  onUnlog: (day: string) => Promise<void>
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
              <CustomMinutes onSubmit={(m) => onLog(yesterday, m)} />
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
            </div>
          </>
        ) : (
          <>
            <p>
              {atRisk ? '⚠️ Studia oggi per non perdere la streak!' : 'Hai studiato oggi?'}
            </p>
            <div className="chips">
              {presets(today, undefined)}
              <CustomMinutes onSubmit={(m) => onLog(today, m)} />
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

function CustomMinutes({ onSubmit }: { onSubmit: (minutes: number) => void }) {
  const [custom, setCustom] = useState('')
  const tooMuch = Number(custom) > MAX_MINUTES
  return (
    <form
      className="custom-min"
      onSubmit={(e) => {
        e.preventDefault()
        const n = parseInt(custom, 10)
        if (n > 0 && n <= MAX_MINUTES) {
          onSubmit(n)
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
      <button className="chip" disabled={!custom || tooMuch}>
        +
      </button>
      {tooMuch && <span className="error small">Massimo 18 ore ({MAX_MINUTES} min) al giorno</span>}
    </form>
  )
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h ${r}m` : `${h}h`
}
