import { useState } from 'react'
import { currentAttempt, resultOf, winners } from '../lib/bets'
import { daysUntil } from '../lib/dates'
import { formatGrade } from '../lib/grades'
import type { Bet, Exam, Member } from '../lib/types'

const KEY = 'countdown-esami:news-closed'

function readClosed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

interface Item {
  id: string
  date: string
  owner: string
  text: React.ReactNode
}

interface Props {
  exams: Exam[]
  bets?: Bet[]
  members: Map<string, Member>
  meId: string
}

/** Esiti delle mie scommesse, ed esami superati dagli amici negli ultimi 7 giorni (senza voto). */
export function GroupNews({ exams, bets = [], members, meId }: Props) {
  const [closed, setClosed] = useState(readClosed)

  const recent = (date: string, days = 7) => {
    const n = daysUntil(date)
    return n <= 0 && n >= -days
  }

  const name = (id: string) => members.get(id)?.name ?? '?'

  const news: Item[] = exams
    .filter((e) => e.member_id !== meId)
    .flatMap((e) => {
      const items: Item[] = []
      // Le scommesse restano 30 giorni: i voti degli scritti spesso si segnano tardi
      for (let attempt = 0; attempt <= currentAttempt(e); attempt++) {
        const result = resultOf(e, attempt)
        const placed = bets.filter((b) => b.exam_id === e.id && b.attempt === attempt)
        const mine = placed.find((b) => b.member_id === meId)
        const date = e.attempts?.[attempt]?.date ?? e.date
        if (result === null || !mine || !recent(date, 30)) continue
        const best = winners(placed, result)
        const got = `${name(e.member_id)} ha preso ${formatGrade(result)} in ${e.title}`
        const points = mine.grade === result ? '+3 punti' : '+1 punto'
        items.push({
          id: `bet:${e.id}:${attempt}`,
          date,
          owner: e.member_id,
          text: best.includes(mine)
            ? `🔮 Hai vinto la scommessa! ${got}, tu avevi detto ${formatGrade(mine.grade)}. ${points}`
            : `🔮 ${got}: vince ${best.map((b) => name(b.member_id)).join(' e ')} (${formatGrade(best[0].grade)})`,
        })
      }
      // L'esito della scommessa dice già che l'esame è andato
      const betOnThis = items.some((i) => i.id === `bet:${e.id}:${currentAttempt(e)}`)
      if (e.done && recent(e.date) && !betOnThis) {
        items.push({ id: e.id, date: e.date, owner: e.member_id, text: <>
          <b>{name(e.member_id)}</b> ha superato <b>{e.title}</b> 🎉
        </> })
      }
      // Un "non passato" compare solo se chi l'ha dato ha chiesto di essere consolato
      const comfort = e.attempts?.find((a) => a.console && recent(a.date))
      if (comfort) {
        items.push({ id: `${e.id}:${comfort.date}`, date: comfort.date, owner: e.member_id, text: <>
          <b>{name(e.member_id)}</b> cerca consolazione dopo <b>{e.title}</b> 🍺
        </> })
      }
      return items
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
      {news.map(({ id, owner, text }) => {
        const m = members.get(owner)
        return (
          <li key={id} style={{ '--c': m?.color } as React.CSSProperties}>
            <span>
              {m?.emoji} {text}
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
