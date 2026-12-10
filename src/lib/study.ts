/** Massimo di studio registrabile in un giorno: 18 ore. */
export const MAX_MINUTES = 18 * 60

export const capMinutes = (m: number) => Math.min(m, MAX_MINUTES)
