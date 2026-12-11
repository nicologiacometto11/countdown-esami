import type { StudyKind } from './types'

/** Due esami sono lo stesso se il nome coincide, senza badare a maiuscole e spazi. */
export const examKey = (title: string) => title.toLowerCase().replace(/\s+/g, '')

export const KINDS: Record<StudyKind, { icon: string; label: string }> = {
  quiz: { icon: '📝', label: 'Quiz' },
  flashcards: { icon: '🃏', label: 'Flashcard' },
  map: { icon: '🗺️', label: 'Mappa concettuale' },
}
