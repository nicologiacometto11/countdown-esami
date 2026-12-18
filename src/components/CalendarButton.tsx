import { useCallback, useEffect, useState } from 'react'
import { buildCalendar } from '../lib/calendar'
import { formatDate } from '../lib/dates'
import { isUpcoming } from '../lib/exams'
import type { Exam } from '../lib/types'
import { useScrollLock } from '../lib/useScrollLock'
import { useSwipeClose } from '../lib/useSwipeClose'

/** Sceglie fra i propri esami ancora da dare e scarica il file: il telefono lo apre nel calendario. */
export function CalendarButton({ exams }: { exams: Exam[] }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const upcoming = exams.filter((e) => isUpcoming(e)).sort((a, b) => a.date.localeCompare(b.date))
  if (upcoming.length === 0) return null

  return (
    <>
      <button className="chip calendar" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        📅 Metti i miei esami nel calendario
      </button>
      {open && <Choose exams={upcoming} onClose={close} />}
    </>
  )
}

function Choose({ exams, onClose }: { exams: Exam[]; onClose: () => void }) {
  useScrollLock(true)
  const sheet = useSwipeClose<HTMLDivElement>(onClose)
  // di partenza tutti scelti: per averli tutti basta un tocco
  const [chosen, setChosen] = useState(() => new Set(exams.map((e) => e.id)))
  const picked = exams.filter((e) => chosen.has(e.id))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (id: string) =>
    setChosen((now) => {
      const next = new Set(now)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const download = () => {
    const url = URL.createObjectURL(new Blob([buildCalendar(picked)], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'esami.ics'
    link.click()
    // Subito sarebbe troppo presto per alcuni browser del telefono
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    onClose()
  }

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className="sheet card pick-exams" role="dialog" aria-modal="true" aria-label="Quali esami nel calendario">
        <div className="grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h3>Nel calendario</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>
        <p className="muted small">Togli la spunta agli esami che non vuoi aggiungere.</p>
        <ul className="pick-list">
          {exams.map((e) => (
            <li key={e.id}>
              <label>
                <input type="checkbox" checked={chosen.has(e.id)} onChange={() => toggle(e.id)} />
                <span>
                  {e.title}
                  <small>{formatDate(e.date)}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <button className="primary full" disabled={picked.length === 0} onClick={download}>
          Aggiungi {picked.length} {picked.length === 1 ? 'esame' : 'esami'}
        </button>
      </div>
    </div>
  )
}
