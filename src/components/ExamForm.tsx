import { useState } from 'react'
import { toDay } from '../lib/dates'
import { examType } from '../lib/examType'
import type { Exam } from '../lib/types'
import { CfuInput, GradeSelect, validCfu } from './GradeFields'

interface Props {
  hasGrades: boolean
  onAdd: (exam: Omit<Exam, 'id' | 'member_id'>) => Promise<void>
}

export function ExamForm({ hasGrades, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [written, setWritten] = useState(false)
  const [oral, setOral] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cfu, setCfu] = useState('')
  const [grade, setGrade] = useState('')

  // Il voto ha senso solo per un esame di oggi o già passato
  const taken = date !== '' && date <= toDay()
  const mark = hasGrades && taken ? grade : ''
  const ready = !!title.trim() && !!date && validCfu(cfu, mark)

  if (!open) {
    return (
      <button className="primary full" onClick={() => setOpen(true)}>
        + Aggiungi un esame
      </button>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    try {
      await onAdd({
        title: title.trim(),
        date,
        notes: examType(written, oral),
        cfu: cfu ? Number(cfu) : null,
        grade: mark ? Number(mark) : null,
        done: !!mark,
      })
      setCfu('')
      setGrade('')
      setTitle('')
      setDate('')
      setWritten(false)
      setOral(false)
      setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card exam-form" onSubmit={submit}>
      <h3>Nuovo esame</h3>
      <input
        autoFocus
        aria-label="Materia"
        placeholder="Materia (es. Basi di dati)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={60}
      />
      <input aria-label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {hasGrades && <CfuInput value={cfu} onChange={setCfu} />}
      {hasGrades && taken && <GradeSelect value={grade} onChange={setGrade} />}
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
        <button type="button" className="ghost" onClick={() => setOpen(false)}>
          Annulla
        </button>
        <button className="primary" disabled={busy || !ready}>
          Salva
        </button>
      </div>
    </form>
  )
}
