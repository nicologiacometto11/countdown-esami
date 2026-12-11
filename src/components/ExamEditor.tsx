import { useState } from 'react'
import { toDay } from '../lib/dates'
import { examType, isExamType, isPartial, PASS } from '../lib/examType'
import { isUndated } from '../lib/exams'
import { cleanTitle } from '../lib/title'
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
  const [pass, setPass] = useState(oldType === PASS)
  const [partial, setPartial] = useState(isPartial(oldType))
  const [cfu, setCfu] = useState(initial?.cfu ? String(initial.cfu) : '')
  const [grade, setGrade] = useState(initial?.grade ? String(initial.grade) : '')
  const [busy, setBusy] = useState(false)

  // Un esame nuovo già dato deve avere i CFU; in modifica restano facoltativi
  const name = cleanTitle(title)
  const vote = pass ? '' : grade
  // Un parziale non ha CFU
  const ready =
    !!name && (!!date || undated) && (partial || (validCfu(cfu, vote) && (!passed || !!initial || !!cfu)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    try {
      // Senza tipo scelto, le eventuali vecchie note scritte a mano restano dove sono
      const keep = initial && !isExamType(initial.notes) ? initial.notes : null
      await onSave({
        title: name,
        date: date || initial!.date,
        notes: pass ? PASS : (examType(written, oral, partial) ?? keep),
        cfu: !partial && cfu ? Number(cfu) : null,
        grade: vote ? Number(vote) : null,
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
      {hasGrades && !partial && <CfuInput value={cfu} onChange={setCfu} />}
      {hasGrades && passed && !pass && <GradeSelect value={grade} onChange={setGrade} none={partial ? 'Senza voto' : undefined} />}
      <div className="chips">
        {(
          [
            ['Scritto', written, () => { setWritten(!written); setPass(false) }],
            ['Orale', oral, () => { setOral(!oral); setPass(false) }],
            ['Idoneità ✓', pass, () => { setPass(!pass); setWritten(false); setOral(false); setPartial(false) }],
            ['Parziale / esonero', partial, () => { setPartial(!partial); setPass(false) }],
          ] as const
        ).map(([label, on, toggle]) => (
          <button type="button" key={label} aria-pressed={on} className={`chip ${on ? 'active' : ''}`} onClick={toggle}>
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
