/** Massimo di studio registrabile in un giorno: 18 ore. */
export const MAX_MINUTES = 18 * 60

export const capMinutes = (m: number) => Math.min(m, MAX_MINUTES)

/** Minuti tra due orari "HH:MM"; se la fine è prima dell'inizio si è andati oltre mezzanotte. */
export function minutesBetween(from: string, to: string): number {
  if (!from || !to) return 0
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return (minutes(to) - minutes(from) + 24 * 60) % (24 * 60)
}
