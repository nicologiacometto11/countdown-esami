import { daysUntil } from './dates'
import type { Exam } from './types'

/**
 * "Data da decidere": non passato e non ancora rimesso in calendario.
 * La data è ancora quella del tentativo fallito, finché non se ne sceglie un'altra.
 */
export const isUndated = (e: Exam) => !e.done && !!e.attempts?.some((a) => a.date === e.date)

/** Da dare, con una data da oggi in poi. */
export const isUpcoming = (e: Exam, today?: string) => !e.done && !isUndated(e) && daysUntil(e.date, today) >= 0
