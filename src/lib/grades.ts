import { isPartial, PASS } from './examType'
import type { Exam } from './types'

/** Nel database la lode è 31; nella media vale 30. */
export const LODE = 31

export const formatGrade = (g: number) => (g === LODE ? '30L' : String(g))

export const formatAverage = (a: number) => a.toFixed(2).replace('.', ',')

/** CFU acquisiti e media dei voti pesata sui CFU, contando solo gli esami passati. */
export function career(exams: Exam[]): { average: number | null; cfu: number } {
  let cfu = 0
  let weighted = 0
  let graded = 0
  for (const e of exams) {
    if (!e.done || !e.cfu || isPartial(e.notes)) continue
    cfu += e.cfu
    if (e.grade && e.notes !== PASS) {
      weighted += Math.min(e.grade, 30) * e.cfu
      graded += e.cfu
    }
  }
  return { average: graded ? weighted / graded : null, cfu }
}

/**
 * Voto di partenza alla laurea: media ponderata × 115 / 30, più 0,02 per ogni CFU con lode.
 * La discussione aggiunge al massimo 5 punti; oltre 110 non si va.
 */
export function degreeMark(exams: Exam[]): { base: number; max: number } | null {
  const { average } = career(exams)
  if (average === null) return null
  const lode = exams
    .filter((e) => e.done && !isPartial(e.notes) && e.notes !== PASS && e.grade === LODE)
    .reduce((sum, e) => sum + (e.cfu ?? 0), 0)
  const base = (average * 115) / 30 + 0.02 * lode
  return { base: Math.min(110, base), max: Math.min(110, base + 5) }
}

/** "2024/25": l'anno accademico comincia a ottobre. */
export function academicYear(date: string): string {
  const [year, month] = date.split('-').map(Number)
  const start = month >= 10 ? year : year - 1
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`
}
