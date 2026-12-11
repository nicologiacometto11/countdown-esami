import { useEffect, useRef, useState } from 'react'
import { daysUntil, formatDate, toDay } from '../lib/dates'
import { PASS } from '../lib/examType'
import { isUndated } from '../lib/exams'
import type { Attempt, Exam } from '../lib/types'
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
  // Appena segnati "non passato": restano qui finché si risponde a "quando lo riprovi?"
  const [retrying, setRetrying] = useState<string[]>([])

  return (
    <>
      {exams
        .filter((e) => retrying.includes(e.id) || (!e.done && !isUndated(e) && daysUntil(e.date) < 0))
        .map((e) => (
          <Question
            key={e.id}
            exam={e}
            {...actions}
            onRetry={(on) => setRetrying((ids) => (on ? [...ids, e.id] : ids.filter((id) => id !== e.id)))}
          />
        ))}
    </>
  )
}

function Question({ exam, hasGrades, hasAttempts, onUpdate, onDelete, onRetry }: Omit<Props, 'exams'> & { exam: Exam; onRetry: (on: boolean) => void }) {
  const [answer, setAnswer] = useState<'passed' | 'moved' | null>(null)
  const [date, setDate] = useState('')
  // Storico com'era al "non passato" (null = non si è risposto così)
  const [failed, setFailed] = useState<Attempt[] | null>(null)
  const [consoled, setConsoled] = useState(false)

  // Se il "non passato" viene annullato dalla barra, la domanda torna quella di prima
  const recorded = useRef(false)
  useEffect(() => {
    if (!failed) {
      recorded.current = false
    } else if ((exam.attempts?.length ?? 0) >= failed.length) {
      recorded.current = true
    } else if (recorded.current) {
      setFailed(null)
      setConsoled(false)
      onRetry(false)
    }
  }, [exam.attempts, failed, onRetry])

  const notPassed = () => {
    // Senza il database aggiornato non c'è dove salvare il tentativo: si toglie come prima
    if (!hasAttempts) return onDelete(exam)
    const attempts = [...(exam.attempts ?? []), { date: exam.date, grade: null }]
    setFailed(attempts)
    onRetry(true)
    onUpdate(exam, { attempts })
  }

  const askComfort = () => {
    const on = !consoled
    setConsoled(on)
    const last = failed!.length - 1
    onUpdate(exam, { attempts: failed!.map((a, i) => (i === last && on ? { ...a, console: true } : a)) })
  }

  if (failed) {
    return (
      <section className="card how">
        <div className="exam-title">{exam.title}</div>
        <form
          className="result-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!date) return
            onUpdate(exam, { date })
            onRetry(false)
          }}
        >
          <p className="small">Quando lo riprovi?</p>
          <input aria-label="Quando lo riprovi?" type="date" min={toDay()} value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="primary" disabled={!date}>
            Salva
          </button>
          <button type="button" className="ghost" onClick={() => onRetry(false)}>
            Salta
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              onUpdate(exam, { attempts: failed.slice(0, -1) })
              setFailed(null)
              setConsoled(false)
              onRetry(false)
            }}
          >
            Ho sbagliato
          </button>
        </form>
        <div className="chips">
          <button type="button" className={`chip ${consoled ? 'active' : ''}`} aria-pressed={consoled} onClick={askComfort}>
            Fammi consolare 🍺
          </button>
          <span className="muted tiny">{consoled ? 'Gli amici lo vedranno' : 'Di suo nessuno viene avvisato'}</span>
        </div>
      </section>
    )
  }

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
            {hasAttempts && exam.notes !== PASS ? 'Ho il voto' : 'Passato'}
          </button>
          <button className="chip" onClick={notPassed}>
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
