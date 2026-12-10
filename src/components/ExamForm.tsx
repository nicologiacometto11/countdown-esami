import { useState } from 'react'
import { toDay } from '../lib/dates'

interface Props {
  onAdd: (title: string, date: string, notes: string) => Promise<void>
}

export function ExamForm({ onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  if (!open) {
    return (
      <button className="primary full" onClick={() => setOpen(true)}>
        + Aggiungi un esame
      </button>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !date) return
    setBusy(true)
    try {
      await onAdd(title.trim(), date, notes.trim())
      setTitle('')
      setDate('')
      setNotes('')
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
        placeholder="Materia (es. Basi di dati)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={60}
      />
      <input type="date" min={toDay()} value={date} onChange={(e) => setDate(e.target.value)} />
      <input
        placeholder="Note (aula, orale/scritto…) — facoltativo"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={120}
      />
      <div className="row">
        <button type="button" className="ghost" onClick={() => setOpen(false)}>
          Annulla
        </button>
        <button className="primary" disabled={busy || !title.trim() || !date}>
          Salva
        </button>
      </div>
    </form>
  )
}
