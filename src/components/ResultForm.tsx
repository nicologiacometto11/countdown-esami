import { useState } from 'react'
import type { Exam } from '../lib/types'
import { CfuInput, GradeSelect, validCfu } from './GradeFields'

interface Props {
  exam: Exam
  onSave: (result: Pick<Exam, 'done' | 'cfu' | 'grade'>) => void
  onCancel: () => void
}

/** CFU e voto di un esame appena superato. */
export function ResultForm({ exam, onSave, onCancel }: Props) {
  const [cfu, setCfu] = useState(exam.cfu ? String(exam.cfu) : '')
  const [grade, setGrade] = useState('')

  return (
    <form
      className="result-form"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({ done: true, cfu: cfu ? Number(cfu) : null, grade: grade ? Number(grade) : null })
      }}
    >
      <CfuInput value={cfu} onChange={setCfu} />
      <GradeSelect value={grade} onChange={setGrade} />
      <button className="primary" disabled={!validCfu(cfu, grade)}>
        Salva
      </button>
      <button type="button" className="ghost" onClick={onCancel}>
        Annulla
      </button>
    </form>
  )
}
