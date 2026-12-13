import type { Member, Studying } from '../lib/types'

/** oltre questo è quasi sicuramente un timer dimenticato acceso */
const FORGOTTEN = 6 * 60

interface Props {
  studying: Studying[]
  members: Map<string, Member>
  meId: string
}

/** Gli amici che hanno il timer acceso in questo momento. */
export function StudyingNow({ studying, members, meId }: Props) {
  const now = studying.flatMap((s) => {
    const member = members.get(s.member_id)
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(s.started_at)) / 60_000))
    return member && member.id !== meId && minutes <= FORGOTTEN ? [{ member, minutes }] : []
  })
  if (now.length === 0) return null

  const names = now.map((n) => n.member.name)
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
  const { minutes } = now[0]

  return (
    <div className="studying" style={{ '--c': now[0].member.color } as React.CSSProperties}>
      <span className="studying-faces" aria-hidden="true">
        {now.map(({ member }) => (
          <span key={member.id} style={{ '--c': member.color } as React.CSSProperties}>
            {member.emoji}
          </span>
        ))}
      </span>
      <span>
        <b>{who}</b> {names.length === 1 ? 'sta studiando' : 'stanno studiando'}
        {names.length === 1 && <small> da {minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`}</small>}
      </span>
    </div>
  )
}
