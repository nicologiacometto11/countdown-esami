import { daysUntil } from './dates'
import { isUpcoming } from './exams'
import type { Bet, Exam } from './types'

/** Il tentativo in corso: 0 la prima volta, +1 a ogni voto rifiutato. */
export const currentAttempt = (e: Exam) => e.attempts?.length ?? 0

/** Voto uscito a quel tentativo (rifiutato o accettato), se c'è. */
export function resultOf(e: Exam, attempt: number): number | null {
  const rejected = e.attempts?.[attempt]
  if (rejected) return rejected.grade
  return attempt === currentAttempt(e) && e.done ? e.grade : null
}

/** Si punta fino a due giorni prima: alla vigilia le scommesse chiudono. */
export const canBet = (e: Exam) => isUpcoming(e) && daysUntil(e.date) >= 2

export function winners(bets: Bet[], result: number): Bet[] {
  const best = Math.min(...bets.map((b) => Math.abs(b.grade - result)))
  return bets.filter((b) => Math.abs(b.grade - result) === best)
}

/** 1 punto a chi va più vicino (anche a pari merito), 3 se indovina il voto. */
export function betPoints(exams: Exam[], bets: Bet[]): Map<string, number> {
  const points = new Map<string, number>()
  for (const e of exams) {
    for (let attempt = 0; attempt <= currentAttempt(e); attempt++) {
      const result = resultOf(e, attempt)
      const placed = bets.filter((b) => b.exam_id === e.id && b.attempt === attempt)
      if (result === null || placed.length === 0) continue
      for (const w of winners(placed, result)) {
        points.set(w.member_id, (points.get(w.member_id) ?? 0) + (w.grade === result ? 3 : 1))
      }
    }
  }
  return points
}
