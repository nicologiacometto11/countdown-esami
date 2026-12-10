import { useState } from 'react'
import { ExamEditor, type ExamValues } from './ExamEditor'

interface Props {
  hasGrades: boolean
  onAdd: (exam: ExamValues) => Promise<void>
}

export function ExamForm({ hasGrades, onAdd }: Props) {
  // 'next' = esame da dare · 'passed' = esame già dato (con voto)
  const [mode, setMode] = useState<'next' | 'passed' | null>(null)

  if (!mode) {
    return (
      <div className="add-buttons">
        <button className="primary" onClick={() => setMode('next')}>
          + Aggiungi un esame
        </button>
        {hasGrades && (
          <button className="chip" onClick={() => setMode('passed')}>
            + Esame già dato
          </button>
        )}
      </div>
    )
  }

  return (
    <ExamEditor
      heading={mode === 'passed' ? 'Esame già dato' : 'Nuovo esame'}
      passed={mode === 'passed'}
      hasGrades={hasGrades}
      onSave={async (values) => {
        await onAdd(values)
        setMode(null)
      }}
      onCancel={() => setMode(null)}
    />
  )
}
