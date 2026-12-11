import { addDays, countdownLabel, daysUntil, formatDate, parseDay, toDay } from '../lib/dates'
import { formatAverage } from '../lib/grades'
import type { Exam, Member } from '../lib/types'
import { formatMinutes } from './StudyToday'

export interface MemberStats {
  member: Member
  streak: number
  best: number
  weekMinutes: number
  days: Set<string>
  nextExam: Exam | undefined
  upcomingCount: number
  average: number | null
  cfu: number
  betPoints?: number
}

interface Props {
  stats: MemberStats[]
  meId: string
}

export function Leaderboard({ stats, meId }: Props) {
  const today = toDay()
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const sorted = [...stats].sort(
    (a, b) => b.streak - a.streak || b.weekMinutes - a.weekMinutes || a.member.name.localeCompare(b.member.name),
  )
  const medals = ['🥇', '🥈', '🥉']
  const initial = (d: string) => 'DLMMGVS'[parseDay(d).getDay()]

  return (
    <ul className="board">
      {sorted.map((s, i) => (
        <li
          key={s.member.id}
          className={`board-row ${s.member.id === meId ? 'me' : ''} ${last7.some((d) => s.days.has(d)) ? '' : 'idle'}`}
          style={{ '--c': s.member.color } as React.CSSProperties}
        >
          <span className="rank">{s.streak > 0 && i < 3 ? medals[i] : i + 1}</span>
          <span className="avatar">{s.member.emoji}</span>
          <div className="board-main">
            <div className="board-name">
              {s.member.name}
              {s.member.id === meId && <span className="you">tu</span>}
            </div>
            <div className="dots" aria-label="Ultimi 7 giorni">
              {last7.map((d) => (
                <span key={d} className={`day ${d === today ? 'today' : ''}`} title={formatDate(d)}>
                  <span className={`dot ${s.days.has(d) ? 'on' : ''}`} />
                  {initial(d)}
                </span>
              ))}
            </div>
            <div className="muted small">
              {s.nextExam
                ? `Prossimo: ${s.nextExam.title} · ${countdownLabel(daysUntil(s.nextExam.date)).toLowerCase()}`
                : 'Nessun esame in programma'}
              {s.upcomingCount > 1 && ` (+${s.upcomingCount - 1})`}
            </div>
            {s.average !== null && (
              <div className="small">
                🎓 media <b>{formatAverage(s.average)}</b>
              </div>
            )}
            {!!s.betPoints && (
              <div className="small">
                🔮 <b>{s.betPoints}</b> {s.betPoints === 1 ? 'punto' : 'punti'} scommesse
              </div>
            )}
          </div>
          <div className="board-stats">
            <div className="streak-pill">🔥 {s.streak}</div>
            <div className="muted small">{formatMinutes(s.weekMinutes)} / 7gg</div>
            <div className="muted tiny">record {s.best}</div>
          </div>
        </li>
      ))}
    </ul>
  )
}
