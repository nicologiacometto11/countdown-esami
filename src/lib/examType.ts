/** Il tipo d'esame è salvato nella colonna `notes` (usata prima per le note libere). */
/** Esame senza voto: vale i CFU ma non entra nella media. */
export const PASS = 'Idoneità'

const BASE = ['Scritto', 'Orale', 'Scritto + orale']
const PARTIAL = 'Parziale'
const TYPES = [...BASE, PASS, PARTIAL, ...BASE.map((t) => `${t} · parziale`)]

export function examType(written: boolean, oral: boolean, partial = false): string | null {
  const how = written && oral ? BASE[2] : written ? BASE[0] : oral ? BASE[1] : null
  if (!partial) return how
  return how ? `${how} · parziale` : PARTIAL
}

/** Le vecchie note scritte a mano non sono un tipo e non si mostrano. */
export const isExamType = (s: string | null): s is string => s !== null && TYPES.includes(s)

/** Parziale o esonero: ha il countdown e un voto, ma i CFU li dà l'esame finale. */
export const isPartial = (s: string | null) => isExamType(s) && /parziale$/i.test(s)
