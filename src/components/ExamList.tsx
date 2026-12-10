import { countdownLabel, daysUntil, formatDate } from '../lib/dates'
import type { Exam, Member } from '../lib/types'

interface Props {
  exams: Exam[]
  members: Map<string, Member>
  meId: string
  showPast: boolean
  onToggleDone: (e: Exam) => void
  onDelete: (e: Exam) => void
}

function urgency(n: number): string {
  if (n < 0) return 'past'
  if (n <= 3) return 'hot'
  if (n <= 10) return 'warm'
  return 'cool'
}

export function ExamList({ exams, members, meId, showPast, onToggleDone, onDelete }: Props) {
  const visible = exams.filter((e) => showPast || daysUntil(e.date) >= 0)

  if (visible.length === 0) {
    return <p className="empty muted">Nessun esame in arrivo. Beati voi 😎</p>
  }

  // Raggruppa per mese
  const groups = new Map<string, Exam[]>()
  for (const e of visible) {
    const [y, m] = e.date.split('-').map(Number)
    const label = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(e)
  }

  return (
    <div className="exam-groups">
      {[...groups].map(([label, list]) => (
        <div key={label}>
          <h4 className="month">{label}</h4>
          <ul className="exam-list">
            {list.map((e) => {
              const m = members.get(e.member_id)
              const n = daysUntil(e.date)
              const mine = e.member_id === meId
              return (
                <li
                  key={e.id}
                  className={`exam ${urgency(n)} ${e.done ? 'done' : ''}`}
                  style={{ '--c': m?.color ?? '#888' } as React.CSSProperties}
                >
                  <div className="countdown">
                    <span className="days">{n > 1 ? n : ''}</span>
                    <span className="label">{n > 1 ? 'giorni' : countdownLabel(n)}</span>
                  </div>
                  <div className="exam-body">
                    <div className="exam-title">{e.title}</div>
                    <div className="exam-meta">
                      <span className="who">
                        {m?.emoji} {m?.name ?? '?'}
                      </span>
                      <span>· {formatDate(e.date)}</span>
                      {e.notes && <span>· {e.notes}</span>}
                    </div>
                  </div>
                  {mine && (
                    <div className="exam-actions">
                      <button
                        className="icon"
                        title={e.done ? 'Segna come da fare' : 'Passato! 🎉'}
                        onClick={() => onToggleDone(e)}
                      >
                        {e.done ? '↩️' : '✅'}
                      </button>
                      <button className="icon" title="Elimina" onClick={() => onDelete(e)}>
                        🗑️
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
