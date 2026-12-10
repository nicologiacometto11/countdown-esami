export interface Member {
  id: string
  name: string
  emoji: string
  color: string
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
}
