import { useState } from 'react'
import { countdownLabel, daysUntil, formatDate } from '../lib/dates'
import { isExamType } from '../lib/examType'
import { formatGrade } from '../lib/grades'
import type { ExamResult } from '../lib/store'
import type { Exam, Member } from '../lib/types'
import { ExamEditor, type ExamValues } from './ExamEditor'
import { CheckIcon, PencilIcon, TrashIcon, UndoIcon } from './Icons'
import { ResultForm } from './ResultForm'

interface Props {
  exams: Exam[]
  members: Map<string, Member>
  meId: string
  showPast: boolean
  hasGrades: boolean
  onResult: (e: Exam, result: ExamResult) => void
  onEdit: (e: Exam, values: ExamValues) => void
  onDelete: (e: Exam) => void
}

function urgency(n: number): string {
  if (n < 0) return 'past'
  if (n <= 3) return 'hot'
  if (n <= 10) return 'warm'
  return 'cool'
}

export function ExamList({ exams, members, meId, showPast, hasGrades, onResult, onEdit, onDelete }: Props) {
  // Esame di cui si stanno inserendo CFU e voto
  const [passing, setPassing] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const toggle = (e: Exam) => {
    if (e.done) onResult(e, { done: false, cfu: e.cfu, grade: null })
    else if (!hasGrades) onResult(e, { done: true, cfu: null, grade: null })
    else setPassing(e.id)
  }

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
                      {isExamType(e.notes) && <span>· {e.notes}</span>}
                      {!!e.cfu && <span>· {e.cfu} CFU</span>}
                      {!!e.grade && <span>· voto {formatGrade(e.grade)}</span>}
                    </div>
                  </div>
                  {mine && (
                    <div className="exam-actions">
                      {/* Prima del giorno d'esame non c'è niente da segnare */}
                      {(e.done || n <= 0) && (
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
