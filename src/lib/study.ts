import { addDays, weekStart } from './dates'
import type { StudyLog } from './types'

/** Massimo di studio registrabile in un giorno: 18 ore. */
export const MAX_MINUTES = 18 * 60

export const capMinutes = (m: number) => Math.min(m, MAX_MINUTES)

/** Minuti tra due orari "HH:MM"; se la fine è prima dell'inizio si è andati oltre mezzanotte. */
export function minutesBetween(from: string, to: string): number {
  if (!from || !to) return 0
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return (minutes(to) - minutes(from) + 24 * 60) % (24 * 60)
}

/** Chi ha studiato di più la settimana scorsa (lunedì → domenica); null se nessuno. */
export function lastWeekWinners(logs: StudyLog[], memberIds: string[], today: string) {
  const end = weekStart(today)
  const start = addDays(end, -7)
  const totals = memberIds.map((id) => ({
    id,
    minutes: logs
      .filter((l) => l.member_id === id && l.day >= start && l.day < end)
      .reduce((sum, l) => sum + capMinutes(l.minutes), 0),
  }))
  const minutes = Math.max(0, ...totals.map((t) => t.minutes))
  return minutes > 0 ? { ids: totals.filter((t) => t.minutes === minutes).map((t) => t.id), minutes } : null
}
