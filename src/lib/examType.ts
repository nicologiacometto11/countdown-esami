/** Il tipo d'esame è salvato nella colonna `notes` (usata prima per le note libere). */
/** Esame senza voto: vale i CFU ma non entra nella media. */
export const PASS = 'Idoneità'

const TYPES = ['Scritto', 'Orale', 'Scritto + orale', PASS]

export function examType(written: boolean, oral: boolean): string | null {
  if (written && oral) return TYPES[2]
  return written ? TYPES[0] : oral ? TYPES[1] : null
}

/** Le vecchie note scritte a mano non sono un tipo e non si mostrano. */
export const isExamType = (s: string | null): s is string => s !== null && TYPES.includes(s)
