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
  // 'next' = esame da dare · 'passed' = esame già dato (con voto)
  const [mode, setMode] = useState<'next' | 'passed' | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [written, setWritten] = useState(false)
  const [oral, setOral] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cfu, setCfu] = useState('')
  const [grade, setGrade] = useState('')

  const passed = mode === 'passed'
  const ready = !!title.trim() && !!date && validCfu(cfu, grade) && (!passed || !!cfu)

  const open = (m: 'next' | 'passed') => {
    setMode(m)
    setDate(m === 'passed' ? toDay() : '')
    setGrade('')
  }

  if (!mode) {
    return (
      <div className="add-buttons">
        <button className="primary" onClick={() => open('next')}>
          + Aggiungi un esame
        </button>
        {hasGrades && (
          <button className="chip" onClick={() => open('passed')}>
            + Esame già dato
          </button>
        )}
      </div>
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
        grade: grade ? Number(grade) : null,
        done: passed,
      })
      setCfu('')
      setGrade('')
      setTitle('')
      setDate('')
      setWritten(false)
      setOral(false)
      setMode(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card exam-form" onSubmit={submit}>
      <h3>{passed ? 'Esame già dato' : 'Nuovo esame'}</h3>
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
        min={passed ? undefined : toDay()}
        max={passed ? toDay() : undefined}
        value={date} onChange={(e) => setDate(e.target.value)} />
      {hasGrades && <CfuInput value={cfu} onChange={setCfu} />}
      {passed && <GradeSelect value={grade} onChange={setGrade} />}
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
        <button type="button" className="ghost" onClick={() => setMode(null)}>
          Annulla
        </button>
        <button className="primary" disabled={busy || !ready}>
          Salva
        </button>
      </div>
    </form>
  )
}
