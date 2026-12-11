/** Date "di calendario" in ora locale, formato YYYY-MM-DD. */
export function toDay(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: string, n: number): string {
  const d = parseDay(s)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

/** Il lunedì della settimana in cui cade la data. */
export function weekStart(s: string): string {
  return addDays(s, -((parseDay(s).getDay() + 6) % 7))
}

/** Giorni da oggi alla data (0 = oggi, negativo = passato). */
export function daysUntil(s: string, today = toDay()): number {
  const ms = parseDay(s).getTime() - parseDay(today).getTime()
  return Math.round(ms / 86_400_000)
}

export function formatDate(s: string): string {
  return parseDay(s).toLocaleDateString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/** "nov 2024": per gli esami passati il giorno non serve. */
export function monthYear(s: string): string {
  return parseDay(s).toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })
}

export function countdownLabel(n: number): string {
  if (n === 0) return 'Oggi!'
  if (n === 1) return 'Domani'
  if (n < 0) return n === -1 ? 'Ieri' : `${-n} giorni fa`
  return `${n} giorni`
}

/**
 * Streak = giorni consecutivi di studio.
 * Se oggi non hai ancora studiato, la streak vale ancora fino a ieri (non si rompe a mezzanotte).
 */
export function computeStreak(days: Set<string>, today = toDay()): number {
  let cursor = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function bestStreak(days: Set<string>): number {
  const sorted = [...days].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Colore di un esame in base ai giorni che mancano. */
export function urgency(n: number): 'past' | 'hot' | 'close' | 'soon' | 'calm' {
  if (n < 0) return 'past'
  if (n <= 3) return 'hot' // rosso che pulsa
  if (n < 7) return 'close' // arancione
  if (n < 14) return 'soon' // giallo
  return 'calm' // verde
}
