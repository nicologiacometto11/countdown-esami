import { addDays } from './dates'
import type { CardState } from './types'

/** Dopo quanti giorni torna una carta, scatola per scatola (1…5). */
const WAIT = [0, 1, 3, 7, 14]

/** "La sapevo": sale di scatola. "Non la sapevo": torna alla prima e resta da ripassare oggi. */
export function grade(state: CardState, card: number, knew: boolean, today: string): CardState {
  const box = knew ? Math.min(5, (state[card]?.box ?? 1) + 1) : 1
  return { ...state, [card]: { box, due: addDays(today, WAIT[box - 1]) } }
}

/** Carte da ripassare oggi: prima le sbagliate, poi le mai viste, poi le altre. */
export function dueCards(state: CardState, total: number, today: string): number[] {
  const rank = (i: number) => state[i]?.box ?? 1.5
  return Array.from({ length: total }, (_, i) => i)
    .filter((i) => !state[i] || state[i].due <= today)
    .sort((a, b) => rank(a) - rank(b) || a - b)
}
