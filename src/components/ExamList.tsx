import { useState } from 'react'
import { countdownLabel, daysUntil, formatDate } from '../lib/dates'
import { isExamType } from '../lib/examType'
import { isUndated, undoLastAttempt } from '../lib/exams'
import { formatGrade } from '../lib/grades'
import type { ExamPatch } from '../lib/store'
import type { Bet, Exam, Member } from '../lib/types'
import { Bets } from './Bets'
import { ExamEditor, type ExamValues } from './ExamEditor'
import { CheckIcon, PencilIcon, TrashIcon, UndoIcon } from './Icons'
import { ResultForm } from './ResultForm'

interface Props {
  exams: Exam[]
  members: Map<string, Member>
  meId: string
  showPast: boolean
  hasGrades: boolean
  onResult: (e: Exam, patch: ExamPatch) => void
  hasAttempts?: boolean
  bets?: Bet[]
  /** assente finché le scommesse non sono disponibili sul database */
  onBet?: (e: Exam, grade: number) => void
  onEdit: (e: Exam, values: ExamValues) => void
  onDelete: (e: Exam) => void
}

function urgency(n: number): string {
  if (n < 0) return 'past'
  if (n <= 3) return 'hot'
  if (n <= 10) return 'warm'
  return 'cool'
}

export function ExamList({ exams, members, meId, showPast, hasGrades, onResult, onEdit, onDelete, hasAttempts, bets = [], onBet }: Props) {
  // Esame di cui si stanno inserendo CFU e voto
  const [passing, setPassing] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const toggle = (e: Exam) => {
    if (e.done) onResult(e, { done: false, cfu: e.cfu, grade: null })
    else if (!hasGrades) onResult(e, { done: true, cfu: null, grade: null })
    else setPassing(e.id)
  }

  const visible = exams.filter((e) => showPast || isUndated(e) || daysUntil(e.date) >= 0)

  if (visible.length === 0) {
    return <p className="empty muted">Nessun esame in arrivo. Beati voi 😎</p>
  }

  // Raggruppa per mese
  const groups = new Map<string, Exam[]>()
  // quelli con la data da decidere in fondo
  for (const e of [...visible].sort((a, b) => Number(isUndated(a)) - Number(isUndated(b)))) {
    const [y, m] = e.date.split('-').map(Number)
    const label = isUndated(e)
      ? 'Data da decidere'
      : new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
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
              const undated = isUndated(e)
              if (editing === e.id) {
                return (
                  <li key={e.id}>
                    <ExamEditor
                      heading="Modifica esame"
                      initial={e}
                      passed={e.done}
                      hasGrades={hasGrades}
                      onSave={(values) => {
                        onEdit(e, values)
                        setEditing(null)
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </li>
                )
              }
              return (
                <li
                  key={e.id}
                  className={`exam ${undated ? '' : urgency(n)} ${e.done ? 'done' : ''}`}
                  style={{ '--c': m?.color ?? '#888' } as React.CSSProperties}
                >
                  <div className="countdown">
                    <span className="days">{undated ? '?' : n > 1 ? n : ''}</span>
                    <span className="label">{undated ? 'data' : n > 1 ? 'giorni' : countdownLabel(n)}</span>
                  </div>
                  <div className="exam-body">
                    <div className="exam-title">{e.title}</div>
                    <div className="exam-meta">
                      <span className="who">
                        {m?.emoji} {m?.name ?? '?'}
                      </span>
                      <span>· {undated ? 'data da decidere' : formatDate(e.date)}</span>
                      {isExamType(e.notes) && <span>· {e.notes}</span>}
                      {!!e.cfu && <span>· {e.cfu} CFU</span>}
                      {!!e.grade && <span>· voto {formatGrade(e.grade)}</span>}
                    </div>
                    {!!e.attempts?.length && (
                      <div className="attempts">
                        {e.attempts.map((a) => (
                          <span key={a.date}>
                            ✗ {a.grade === null ? 'non passato' : `${formatGrade(a.grade)} rifiutato`} ·{' '}
                            {formatDate(a.date)}
                          </span>
                        ))}
                        {mine && !e.done && (
                          <button
                            className="undo-attempt"
                            onClick={() => {
                              const back = formatDate(e.attempts![e.attempts!.length - 1].date)
                              if (confirm(`Annullo l'ultimo tentativo di "${e.title}"? Torna alla data di ${back}.`))
                                onResult(e, undoLastAttempt(e))
                            }}
                          >
                            Annulla l’ultimo tentativo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {onBet && (
                    <Bets exam={e} bets={bets} members={members} meId={meId} onBet={(grade) => onBet(e, grade)} />
                  )}
                  {mine && (
                    <div className="exam-actions">
                      {/* Prima del giorno d'esame non c'è niente da segnare */}
                      {(e.done || (n <= 0 && !undated)) && (
                        <button
                          className="icon"
                          title={e.done ? 'Segna come da fare' : 'Passato! 🎉'}
                          onClick={() => toggle(e)}
                        >
                          {e.done ? <UndoIcon /> : <CheckIcon />}
                          {e.done ? 'Ripristina' : 'Superato'}
                        </button>
                      )}
                      <button className="icon" title="Modifica" onClick={() => setEditing(e.id)}>
                        <PencilIcon />
                        Modifica
                      </button>
                      <button className="icon" title="Elimina" onClick={() => onDelete(e)}>
                        <TrashIcon />
                        Elimina
                      </button>
                    </div>
                  )}
                  {passing === e.id && (
                    <ResultForm
                      exam={e}
                      canReject={hasAttempts}
                      onSave={(result) => {
                        onResult(e, result)
                        setPassing(null)
                      }}
                      onCancel={() => setPassing(null)}
                    />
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
