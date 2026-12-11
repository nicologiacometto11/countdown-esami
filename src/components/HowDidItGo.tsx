import { useState } from 'react'
import { daysUntil, formatDate, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'
import { ResultForm } from './ResultForm'

interface Props {
  /** i miei esami */
  exams: Exam[]
  hasGrades: boolean
  hasAttempts?: boolean
  onUpdate: (e: Exam, patch: Partial<Exam>) => void
  onDelete: (e: Exam) => void
}

/** Per gli esami con la data passata e ancora da segnare. */
export function HowDidItGo({ exams, ...actions }: Props) {
  return (
    <>
      {exams
        .filter((e) => !e.done && daysUntil(e.date) < 0)
        .map((e) => (
          <Question key={e.id} exam={e} {...actions} />
        ))}
    </>
  )
}

function Question({ exam, hasGrades, hasAttempts, onUpdate, onDelete }: Omit<Props, 'exams'> & { exam: Exam }) {
  const [answer, setAnswer] = useState<'passed' | 'moved' | null>(null)
  const [date, setDate] = useState('')

  return (
    <section className="card how">
      <div className="muted small">Com'è andata? · {formatDate(exam.date)}</div>
      <div className="exam-title">{exam.title}</div>

      {answer === null && (
        <div className="chips">
          <button
            className="chip"
            onClick={() => (hasGrades ? setAnswer('passed') : onUpdate(exam, { done: true }))}
          >
            {hasAttempts ? 'Ho il voto' : 'Passato'}
          </button>
          <button
            className="chip"
            onClick={() => {
              if (confirm(`Tolgo "${exam.title}" dalla lista?`)) onDelete(exam)
            }}
          >
            Non passato
          </button>
          <button className="chip" onClick={() => setAnswer('moved')}>
            Spostato
          </button>
        </div>
      )}

      {answer === 'passed' && (
        <ResultForm exam={exam} canReject={hasAttempts} onSave={(r) => onUpdate(exam, r)} onCancel={() => setAnswer(null)} />
      )}

      {answer === 'moved' && (
        <form
          className="result-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (date) onUpdate(exam, { date })
          }}
        >
          <input aria-label="Nuova data" type="date" min={toDay()} value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="primary" disabled={!date}>
            Salva
          </button>
          <button type="button" className="ghost" onClick={() => setAnswer(null)}>
            Annulla
          </button>
        </form>
      )}
    </section>
  )
}
