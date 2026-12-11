import { useState } from 'react'
import { toDay } from '../lib/dates'
import { examType, isExamType } from '../lib/examType'
import { isUndated } from '../lib/exams'
import type { Exam } from '../lib/types'
import { CfuInput, GradeSelect, validCfu } from './GradeFields'

export type ExamValues = Omit<Exam, 'id' | 'member_id'>

interface Props {
  heading: string
  /** valori di partenza quando si modifica un esame esistente */
  initial?: Exam
  /** esame già dato: si chiede il voto */
  passed: boolean
  hasGrades: boolean
  onSave: (values: ExamValues) => unknown
  onCancel: () => void
}

export function ExamEditor({ heading, initial, passed, hasGrades, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '')
  // Data da decidere: il campo parte vuoto e può restarlo
  const undated = !!initial && isUndated(initial)
  const [date, setDate] = useState(undated ? '' : (initial?.date ?? (passed ? toDay() : '')))
  const oldType = isExamType(initial?.notes ?? null) ? initial!.notes! : ''
  const [written, setWritten] = useState(oldType.includes('Scritto'))
  const [oral, setOral] = useState(/orale/i.test(oldType))
  const [cfu, setCfu] = useState(initial?.cfu ? String(initial.cfu) : '')
  const [grade, setGrade] = useState(initial?.grade ? String(initial.grade) : '')
  const [busy, setBusy] = useState(false)

  // Un esame nuovo già dato deve avere i CFU; in modifica restano facoltativi
  const ready = !!title.trim() && (!!date || undated) && validCfu(cfu, grade) && (!passed || !!initial || !!cfu)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    try {
      // Senza tipo scelto, le eventuali vecchie note scritte a mano restano dove sono
      const keep = initial && !isExamType(initial.notes) ? initial.notes : null
      await onSave({
        title: title.trim(),
        date: date || initial!.date,
        notes: examType(written, oral) ?? keep,
        cfu: cfu ? Number(cfu) : null,
        grade: grade ? Number(grade) : null,
        done: passed,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card exam-form" onSubmit={submit}>
      <h3>{heading}</h3>
      <input
        autoFocus
        aria-label="Materia"
        placeholder="Materia (es. Basi di dati)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={60}
      />
      <input
        aria-label="Data"
        type="date"
        min={(!passed && !initial) || undated ? toDay() : undefined}
        max={passed ? toDay() : undefined}
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      {hasGrades && <CfuInput value={cfu} onChange={setCfu} />}
      {hasGrades && passed && <GradeSelect value={grade} onChange={setGrade} />}
      <div className="chips">
        {(
          [
            ['Scritto', written, setWritten],
            ['Orale', oral, setOral],
          ] as const
        ).map(([label, on, set]) => (
          <button
            type="button"
            key={label}
            aria-pressed={on}
            className={`chip ${on ? 'active' : ''}`}
            onClick={() => set(!on)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" className="ghost" onClick={onCancel}>
          Annulla
        </button>
        <button className="primary" disabled={busy || !ready}>
          Salva
        </button>
      </div>
    </form>
  )
}
