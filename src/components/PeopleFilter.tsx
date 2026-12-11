import type { Member } from '../lib/types'

interface Props {
  members: Member[]
  /** id della persona, oppure 'all' */
  value: string
  onChange: (value: string) => void
}

export function PeopleFilter({ members, value, onChange }: Props) {
  const people = [{ id: 'all', name: 'Tutti', emoji: '👥', color: 'var(--me)' }, ...members]
  return (
    <div className="people">
      {people.map((p) => (
        <button
          key={p.id}
          className={`person ${value === p.id ? 'active' : ''}`}
          style={{ '--c': p.color } as React.CSSProperties}
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
        >
          <span className="face" aria-hidden="true">
            {p.emoji}
          </span>
          <span className="person-name">{p.name}</span>
        </button>
      ))}
    </div>
  )
}
