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
}
