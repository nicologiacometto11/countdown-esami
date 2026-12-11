import { canBet, currentAttempt, resultOf, winners } from '../lib/bets'
import { formatGrade, LODE } from '../lib/grades'
import type { Bet, Exam, Member } from '../lib/types'

interface Props {
  exam: Exam
  bets: Bet[]
  members: Map<string, Member>
  meId: string
  onBet: (grade: number) => void
}

export function Bets({ exam, bets, members, meId, onBet }: Props) {
  const mine = exam.member_id === meId
  const attempt = currentAttempt(exam)
  const of = (n: number) => bets.filter((b) => b.exam_id === exam.id && b.attempt === n)
  const open = canBet(exam)
  const placed = of(attempt)
  const my = placed.find((b) => b.member_id === meId)

  // L'ultimo tentativo che ha un voto: lì le scommesse si scoprono
  const last = exam.done ? attempt : attempt - 1
  const result = last >= 0 ? resultOf(exam, last) : null
  const revealed = result !== null ? of(last) : []
  // Non passato: le scommesse di quel tentativo si chiudono senza vincitori
  const closed = !exam.done && attempt > 0 && exam.attempts![attempt - 1].grade === null && of(attempt - 1).length > 0
  const name = (b: Bet) => members.get(b.member_id)?.name ?? '?'

  const hidden = !exam.done && placed.length > 0
  if (!(open && !mine) && !hidden && revealed.length === 0 && !closed) return null

  return (
    <div className="bets">
      {open && !mine && (
        <select
          aria-label="La tua scommessa"
          className={my ? 'placed' : ''}
          value={my?.grade ?? ''}
          onChange={(e) => e.target.value && onBet(Number(e.target.value))}
        >
          <option value="">🔮 Scommetti sul voto</option>
          {Array.from({ length: LODE - 17 }, (_, i) => LODE - i).map((g) => (
            <option key={g} value={g}>
              🔮 Hai detto {formatGrade(g)}
            </option>
          ))}
        </select>
      )}
      {hidden && (
        <span className="muted small">
          {placed.length === 1 ? '1 scommessa' : `${placed.length} scommesse`}
          {mine && ' sul tuo voto'}
        </span>
      )}
      {closed && <span className="muted small">🔮 Scommesse chiuse: nessun punto</span>}
      {revealed.length > 0 && (
        <span className="small">
          🔮 {revealed.map((b) => `${name(b)} ${formatGrade(b.grade)}`).join(' · ')} → vince{' '}
          <b>{winners(revealed, result!).map(name).join(' e ')}</b>
        </span>
      )}
    </div>
  )
}
