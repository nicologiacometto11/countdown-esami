import type { Snapshot } from './types'

/** Ultima copia scaricata dei dati, per aprire l'app anche senza rete. */
const KEY = 'countdown-esami:snapshot'

export function readSnapshot(): Snapshot | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Snapshot | null
  } catch {
    return null
  }
}

export function saveSnapshot(s: Snapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* spazio finito o storage non disponibile */
  }
}
