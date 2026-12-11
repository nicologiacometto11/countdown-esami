import type { ExamPatch } from './store'
import type { Exam } from './types'

/** Cosa dire nella barra "Annulla"; null per i ritocchi che non ne hanno bisogno. */
export function describeChange(e: Exam, patch: ExamPatch): string | null {
  const before = e.attempts?.length ?? 0
  const after = patch.attempts?.length ?? before
  const title = `"${e.title}"`
  if (after > before) return patch.attempts![after - 1].grade === null ? `${title}: non passato` : `${title}: voto rifiutato`
  if (after < before) return `${title}: tentativo tolto`
  if (patch.done === true) return `${title}: superato`
  if (patch.done === false && e.done) return `${title}: ripristinato`
  if (patch.date && patch.date !== e.date) return `${title}: data cambiata`
  return null
}

/** I valori di adesso, solo per i campi che stanno per cambiare. */
export function previousValues(e: Exam, patch: ExamPatch): ExamPatch {
  const keys = Object.keys(patch) as (keyof ExamPatch)[]
  return Object.fromEntries(keys.map((k) => [k, k === 'attempts' ? (e.attempts ?? []) : e[k]]))
}
