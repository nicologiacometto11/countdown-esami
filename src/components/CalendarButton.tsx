import { buildCalendar } from '../lib/calendar'
import { daysUntil } from '../lib/dates'
import type { Exam } from '../lib/types'

/** Scarica i propri esami ancora da dare: il telefono li apre nel calendario. */
export function CalendarButton({ exams }: { exams: Exam[] }) {
  const upcoming = exams.filter((e) => !e.done && daysUntil(e.date) >= 0)
  if (upcoming.length === 0) return null

  const download = () => {
    const url = URL.createObjectURL(new Blob([buildCalendar(upcoming)], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'esami.ics'
    link.click()
    // Subito sarebbe troppo presto per alcuni browser del telefono
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <button className="chip calendar" onClick={download}>
      📅 Metti i miei esami nel calendario
    </button>
  )
}
