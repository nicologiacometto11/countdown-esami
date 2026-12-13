export interface Member {
  id: string
  name: string
  emoji: string
  color: string
}

export interface Attempt {
  date: string
  grade: number | null // null = non passato; un numero = voto rifiutato
  console?: boolean // ha chiesto di essere consolato
}

export interface Bet {
  id: string
  exam_id: string
  member_id: string
  attempt: number // quanti tentativi rifiutati c'erano al momento
  grade: number
}

export interface Exam {
  id: string
  member_id: string
  title: string
  date: string // YYYY-MM-DD
  notes: string | null
  done: boolean
  cfu: number | null
  grade: number | null // 31 = 30 e lode
  /** voti rifiutati; manca finché tentativi-scommesse.sql non è stato eseguito */
  attempts?: Attempt[]
  /** quando è stato segnato superato; manca finché notifiche.sql non è stato eseguito */
  passed_at?: string | null
}

export interface StudyLog {
  id: string
  member_id: string
  day: string // YYYY-MM-DD
  minutes: number
}

export interface Snapshot {
  members: Member[]
  exams: Exam[]
  logs: StudyLog[]
  /** false finché supabase/voti.sql non è stato eseguito */
  hasGrades: boolean
  hasAttempts?: boolean
  bets?: Bet[]
  hasBets?: boolean
  /** false finché supabase/studio-ai.sql non è stato eseguito */
  hasStudy?: boolean
  /** quali materiali esistono e a quale esame sono legati (il contenuto si scarica aprendoli) */
  studySets?: Pick<StudySet, 'id' | 'exam_id'>[]
  /** chi ha il timer acceso; vuoto finché supabase/studiando.sql non è stato eseguito */
  studying?: Studying[]
}

export interface Studying {
  member_id: string
  started_at: string
}

/* ---------- Studia con l'AI ---------- */

export type StudyKind = 'quiz' | 'flashcards' | 'map'

export interface QuizItem {
  domanda: string
  opzioni: string[]
  giusta: number // 0-3
  spiegazione: string
}

export interface Card {
  fronte: string
  retro: string
}

export interface MapNode {
  testo: string
  figli: MapNode[]
}

export interface MapData {
  titolo: string
  nodi: MapNode[]
}

export type StudyContent = QuizItem[] | Card[] | MapData

export interface StudySet {
  id: string
  exam_id: string
  member_id: string // chi l'ha creato
  kind: StudyKind
  title: string
  topic: string | null
  content: StudyContent
  created_at: string
}

/** Scatole di Leitner: per ogni carta (indice) in quale scatola sta e quando torna. */
export type CardState = Record<number, { box: number; due: string }>

export interface StudyProgress {
  set_id: string
  member_id: string
  best_score: number | null
  flashcard_state: CardState
}
