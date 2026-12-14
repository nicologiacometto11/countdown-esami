import { daysUntil } from './dates'
import type { Exam } from './types'

/**
 * "Data da decidere": non passato e non ancora rimesso in calendario.
 * La data è ancora quella del tentativo fallito, finché non se ne sceglie un'altra.
 */
export const isUndated = (e: Exam) => !e.done && !!e.attempts?.some((a) => a.date === e.date)

/** Da dare, con una data da oggi in poi. */
export const isUpcoming = (e: Exam, today?: string) => !e.done && !isUndated(e) && daysUntil(e.date, today) >= 0

/** Già dato, o con la data trascorsa: sta nella vista "Passati". */
export const isPast = (e: Exam) => e.done || (!isUndated(e) && daysUntil(e.date) < 0)

/** Cancella l'ultimo tentativo segnato (per sbaglio) e riporta l'esame a quella data. */
export function undoLastAttempt(e: Exam) {
  const attempts = e.attempts ?? []
  // niente da annullare: si lascia tutto com'è
  if (!attempts.length) return { attempts, date: e.date, done: e.done, grade: e.grade }
  return { attempts: attempts.slice(0, -1), date: attempts[attempts.length - 1].date, done: false, grade: null }
}
