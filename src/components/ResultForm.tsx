import { useState } from 'react'
import { addDays, toDay } from '../lib/dates'
import { isPartial, PASS } from '../lib/examType'
import type { ExamPatch } from '../lib/store'
import type { Exam } from '../lib/types'
import { CfuInput, GradeSelect, validCfu } from './GradeFields'

interface Props {
  exam: Exam
  /** si può rifiutare il voto (serve il database aggiornato) */
  canReject?: boolean
  onSave: (patch: ExamPatch) => void
  onCancel: () => void
}

/** CFU e voto di un esame appena dato; il voto si può anche rifiutare. */
export function ResultForm({ exam, canReject, onSave, onCancel }: Props) {
  const [cfu, setCfu] = useState(exam.cfu ? String(exam.cfu) : '')
  const [grade, setGrade] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [retry, setRetry] = useState('')

  const partial = isPartial(exam.notes)

  return (
    <form
      className="result-form"
      onSubmit={(e) => {
        e.preventDefault()
        const credits = !partial && cfu ? Number(cfu) : null
        if (!rejecting) return onSave({ done: true, cfu: credits, grade: grade ? Number(grade) : null })
        if (!retry) return
        onSave({
          done: false,
          grade: null,
          cfu: credits,
          date: retry,
          attempts: [...(exam.attempts ?? []), { date: exam.date, grade: Number(grade) }],
        })
      }}
    >
      {rejecting ? (
        <>
          <p className="small">
            Rifiuti il {grade === '31' ? '30L' : grade}. Quando lo ridai? Se non lo sai, metti una data indicativa: la
            cambi con Modifica.
          </p>
          <input
            aria-label="Quando lo ridai?"
            type="date"
            min={addDays(toDay(), 1)}
            value={retry}
            onChange={(e) => setRetry(e.target.value)}
          />
        </>
      ) : (
        <>
          {!partial && <CfuInput value={cfu} onChange={setCfu} />}
          {exam.notes !== PASS && (
            <GradeSelect value={grade} onChange={setGrade} none={partial ? 'Senza voto' : undefined} />
          )}
        </>
      )}
      <button className="primary" disabled={rejecting ? !retry : !partial && !validCfu(cfu, grade)}>
        Salva
      </button>
      {canReject && !rejecting && grade && (
        <button type="button" className="chip" onClick={() => setRejecting(true)}>
          Rifiuto il voto
        </button>
      )}
      <button type="button" className="ghost" onClick={onCancel}>
        Annulla
      </button>
    </form>
  )
}
