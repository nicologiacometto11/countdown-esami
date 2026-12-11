import { useState } from 'react'
import { daysUntil } from '../lib/dates'
import type { Exam, Member } from '../lib/types'

const KEY = 'countdown-esami:news-closed'

function readClosed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

interface Props {
  exams: Exam[]
  members: Map<string, Member>
  meId: string
}

/** Esami superati dagli amici negli ultimi 7 giorni (senza voto). */
export function GroupNews({ exams, members, meId }: Props) {
  const [closed, setClosed] = useState(readClosed)

  const recent = (date: string) => {
    const n = daysUntil(date)
    return n <= 0 && n >= -7
  }

  const news = exams
    .filter((e) => e.member_id !== meId)
    .flatMap((e) => {
      // Un "non passato" compare solo se chi l'ha dato ha chiesto di essere consolato
      const comfort = e.attempts?.find((a) => a.console && recent(a.date))
      return [
        ...(e.done && recent(e.date) ? [{ id: e.id, date: e.date, exam: e, passed: true }] : []),
        ...(comfort ? [{ id: `${e.id}:${comfort.date}`, date: comfort.date, exam: e, passed: false }] : []),
      ]
    })
    .filter((item) => !closed.includes(item.id))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)

  if (news.length === 0) return null

  const close = (id: string) => {
    const next = [...closed, id]
    localStorage.setItem(KEY, JSON.stringify(next))
    setClosed(next)
  }

  return (
    <ul className="news">
      {news.map(({ id, exam: e, passed }) => {
        const m = members.get(e.member_id)
        return (
          <li key={id} style={{ '--c': m?.color } as React.CSSProperties}>
            <span>
              {m?.emoji} <b>{m?.name}</b> {passed ? 'ha superato' : 'cerca consolazione dopo'} <b>{e.title}</b>{' '}
              {passed ? '🎉' : '🍺'}
            </span>
            <button aria-label="Chiudi" onClick={() => close(id)}>
              ✕
            </button>
          </li>
        )
      })}
    </ul>
  )
}
