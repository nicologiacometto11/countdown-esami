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

  const news = exams
    .filter((e) => {
      const n = daysUntil(e.date)
      return e.done && e.member_id !== meId && n <= 0 && n >= -7 && !closed.includes(e.id)
    })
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
      {news.map((e) => {
        const m = members.get(e.member_id)
        return (
          <li key={e.id} style={{ '--c': m?.color } as React.CSSProperties}>
            <span>
              {m?.emoji} <b>{m?.name}</b> ha superato <b>{e.title}</b> 🎉
            </span>
            <button aria-label="Chiudi" onClick={() => close(e.id)}>
              ✕
            </button>
          </li>
        )
      })}
    </ul>
  )
}
