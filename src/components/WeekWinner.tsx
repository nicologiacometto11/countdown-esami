import type { Member } from '../lib/types'
import { formatMinutes } from './StudyToday'

interface Props {
  winners: { ids: string[]; minutes: number }
  members: Map<string, Member>
  meId: string
  onOpen: () => void
}

/** Il lunedì le ore ripartono da zero: qui resta chi ha vinto la settimana prima. */
export function WeekWinner({ winners, members, meId, onOpen }: Props) {
  const { ids, minutes } = winners
  // se ci sono anch'io, per primo
  const names = [...ids]
    .sort((a, b) => Number(b === meId) - Number(a === meId))
    .map((id) => (id === meId ? 'tu' : (members.get(id)?.name ?? '?')))
  const who =
    names.length === 1
      ? `${ids[0] === meId ? 'hai' : 'ha'} vinto ${names[0]}`
      : `pari merito: ${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`

  return (
    <button className="winner" onClick={onOpen}>
      <span aria-hidden="true">🏆</span>
      <span>
        La settimana scorsa {who} con <b>{formatMinutes(minutes)}</b>
      </span>
    </button>
  )
}
