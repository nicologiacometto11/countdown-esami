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
    if (!e.done || !e.cfu) continue
    cfu += e.cfu
    if (e.grade) {
      weighted += Math.min(e.grade, 30) * e.cfu
      graded += e.cfu
    }
  }
  return { average: graded ? weighted / graded : null, cfu }
}
