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
}
