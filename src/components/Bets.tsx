import { useState } from 'react'
import { canBet, currentAttempt, resultOf, winners } from '../lib/bets'
import { daysUntil } from '../lib/dates'
import { isUndated } from '../lib/exams'
import { formatGrade, LODE } from '../lib/grades'
import type { Bet, Exam, Member } from '../lib/types'

const GRADES = Array.from({ length: LODE - 17 }, (_, i) => 18 + i)

interface Props {
  exam: Exam
  bets: Bet[]
  members: Map<string, Member>
  meId: string
  onBet: (grade: number) => void
}

export function Bets({ exam, bets, members, meId, onBet }: Props) {
  const [picking, setPicking] = useState(false)
  const mine = exam.member_id === meId
  const attempt = currentAttempt(exam)
  const of = (n: number) => bets.filter((b) => b.exam_id === exam.id && b.attempt === n)
  const placed = of(attempt)
  const my = placed.find((b) => b.member_id === meId)
  const open = canBet(exam) && !mine

  // L'ultimo tentativo che ha un voto: lì si vede chi ha vinto
  const last = exam.done ? attempt : attempt - 1
  const result = last >= 0 ? resultOf(exam, last) : null
  const decided = result !== null ? of(last) : []
  // Dal giorno dell'esame le puntate si scoprono, prima no
  const revealed = !exam.done && !isUndated(exam) && daysUntil(exam.date) <= 0 ? placed : []
  const waiting = !exam.done && revealed.length === 0 && placed.length > 0
  // Non passato: le scommesse di quel tentativo si chiudono senza vincitori
  const closed = !exam.done && attempt > 0 && exam.attempts![attempt - 1].grade === null && of(attempt - 1).length > 0

  if (!open && !waiting && !revealed.length && !decided.length && !closed) return null

  const name = (b: Bet) => members.get(b.member_id)?.name ?? '?'
  const list = (all: Bet[]) => all.map((b) => `${name(b)} ${formatGrade(b.grade)}`).join(' · ')
  const count = placed.length === 1 ? '1 scommessa' : `${placed.length} scommesse`
  const summary = my ? `Hai detto ${formatGrade(my.grade)} · ${count}` : count

  return (
    <div className="bets">
      {open && (
        <button className={`chip ${my ? 'active' : ''}`} aria-expanded={picking} onClick={() => setPicking(!picking)}>
          {my ? `🔮 ${summary}` : '🔮 Scommetti sul voto'}
        </button>
      )}
      {open && !my && waiting && <span className="muted small">{count}</span>}
      {!open && waiting && (
        <span className="muted small">{mine ? `${count} sul tuo voto` : `🔮 ${summary} · chiuse`}</span>
      )}
      {open && picking && (
        <div className="bet-grid">
          {GRADES.map((g) => (
            <button
              key={g}
              className={`chip ${my?.grade === g ? 'active' : ''}`}
              aria-pressed={my?.grade === g}
              onClick={() => {
                onBet(g)
                setPicking(false)
              }}
            >
              {formatGrade(g)}
            </button>
          ))}
        </div>
      )}
      {revealed.length > 0 && <span className="small">🔮 {list(revealed)}</span>}
      {closed && <span className="muted small">🔮 Scommesse chiuse: nessun punto</span>}
      {decided.length > 0 && (
        <span className="small">
          🔮 {list(decided)} → vince <b>{winners(decided, result!).map(name).join(' e ')}</b>
        </span>
      )}
    </div>
  )
}
