import type { ReactNode } from 'react'
import { countdownLabel, daysUntil, formatDate, urgency } from '../lib/dates'
import { isExamType } from '../lib/examType'
import { isUndated, isUpcoming } from '../lib/exams'
import type { Exam, Member } from '../lib/types'
import type { MemberStats } from './Leaderboard'

interface Props {
  me: Member
  exams: Exam[]
  members: Map<string, Member>
  stats: MemberStats[]
  /** assente finché "Studia con l'AI" non è disponibile */
  onStudy?: (e: Exam) => void
  materials: (e: Exam) => number
  onExams: () => void
  onBoard: () => void
  /** domande e notizie, in cima */
  alerts: ReactNode
  /** barra dei CFU */
  progress: ReactNode
  study: ReactNode
}

/** La schermata "Oggi": il prossimo esame, lo studio e cosa succede agli altri. */
export function Home({ me, exams, members, stats, onStudy, materials, onExams, onBoard, alerts, progress, study }: Props) {
  const upcoming = exams.filter((e) => isUpcoming(e)).sort((a, b) => a.date.localeCompare(b.date))
  const next = upcoming.find((e) => e.member_id === me.id)
  const soon = upcoming.filter((e) => e !== next).slice(0, 4)
  const n = next ? daysUntil(next.date) : 0
  const ready = next ? materials(next) : 0
  const ranking = [...stats].sort((a, b) => b.streak - a.streak || b.weekMinutes - a.weekMinutes)

  return (
    <>
      {alerts}

      <section className={`hero card ${next ? urgency(n) : ''}`}>
        {next ? (
          <>
            <div className="muted small">Il tuo prossimo esame</div>
            <div className="hero-title">{next.title}</div>
            <div className="hero-count">
              {n > 1 ? (
                <>
                  <b>{n}</b> giorni
                </>
              ) : (
                <b>{countdownLabel(n)}</b>
              )}
            </div>
            <div className="hero-meta">
              {formatDate(next.date)}
              {isExamType(next.notes) && ` · ${next.notes}`}
              {!!next.cfu && ` · ${next.cfu} CFU`}
            </div>
            {onStudy && (
              <button className="hero-action" onClick={() => onStudy(next)}>
                🧠 {ready ? `Ripassa · ${ready} ${ready === 1 ? 'materiale' : 'materiali'}` : 'Prepara un quiz'}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="hero-title">
              {exams.some((e) => e.member_id === me.id && isUndated(e)) ? 'Nessuna data in programma' : 'Nessun esame in vista 🎉'}
            </div>
            <button className="hero-action" onClick={onExams}>
              + Aggiungi un esame
            </button>
          </>
        )}
      </section>

      {study}
      {progress}

      {soon.length > 0 && (
        <section>
          <div className="section-head">
            <h4>In arrivo</h4>
            <button onClick={onExams}>Tutti gli esami ›</button>
          </div>
          <ul className="upcoming">
            {soon.map((e) => {
              const m = members.get(e.member_id)
              const days = daysUntil(e.date)
              return (
                <li key={e.id} style={{ '--c': m?.color ?? '#888' } as React.CSSProperties}>
                  <button onClick={onExams}>
                    <span className={`soon-days ${urgency(days)}`}>
                      <b>{days > 1 ? days : days === 1 ? '1' : '!'}</b>
                      <small>{days > 1 ? 'giorni' : days === 1 ? 'domani' : 'oggi'}</small>
                    </span>
                    <span className="soon-text">
                      <b>{e.title}</b>
                      <small>{formatDate(e.date)}</small>
                    </span>
                    <span className="soon-who">
                      <span>{m?.emoji}</span>
                      <small>{m?.name}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {ranking.length > 1 && (
        <section>
          <div className="section-head">
            <h4>Classifica</h4>
            <button onClick={onBoard}>Vedi tutta ›</button>
          </div>
          <button className="podium card" onClick={onBoard}>
            {ranking.slice(0, 3).map((s, i) => (
              <span key={s.member.id} style={{ '--c': s.member.color } as React.CSSProperties}>
                <span className="podium-face">{s.member.emoji}</span>
                <b>
                  {['🥇', '🥈', '🥉'][i]} {s.member.name}
                </b>
                <small>🔥 {s.streak}</small>
              </span>
            ))}
          </button>
        </section>
      )}
    </>
  )
}
