import { useEffect, useRef, useState } from 'react'
import { currentAttempt, resultOf, winners } from '../lib/bets'
import { daysUntil, toDay } from '../lib/dates'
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

/** Esiti delle mie scommesse (30 giorni), esami superati dagli amici (5 giorni, senza voto) e richieste di consolazione (3 giorni). */
export function GroupNews({ exams, bets = [], members, meId }: Props) {
  const [closed, setClosed] = useState(readClosed)
  const [page, setPage] = useState(0)
  const [held, setHeld] = useState(false)
  const list = useRef<HTMLUListElement>(null)

  const recent = (date: string, days: number) => {
    const n = daysUntil(date)
    return n <= 0 && n >= -days
  }

  const name = (id: string) => members.get(id)?.name ?? '?'

  // Se il voto arriva tardi, la notizia parte da quando viene segnato, non dal giorno dell'esame
  const passedDay = (e: Exam) => {
    const marked = e.passed_at ? toDay(new Date(e.passed_at)) : e.date
    return marked > e.date ? marked : e.date
  }

  const news: Item[] = exams
    .filter((e) => e.member_id !== meId)
    .flatMap((e) => {
      const items: Item[] = []
      // Le scommesse restano 30 giorni: i voti degli scritti spesso si segnano tardi
      for (let attempt = 0; attempt <= currentAttempt(e); attempt++) {
        const result = resultOf(e, attempt)
        const placed = bets.filter((b) => b.exam_id === e.id && b.attempt === attempt)
        const mine = placed.find((b) => b.member_id === meId)
        const date = e.attempts?.[attempt]?.date ?? passedDay(e)
        if (result === null || !mine || !recent(date, 30)) continue
        const best = winners(placed, result)
        // corte: stanno nella pillola senza diventare alta
        const got = `${name(e.member_id)}: ${formatGrade(result)} in ${e.title}`
        const points = mine.grade === result ? '+3' : '+1'
        items.push({
          id: `bet:${e.id}:${attempt}`,
          date,
          owner: e.member_id,
          text: best.includes(mine)
            ? `🔮 Hai vinto! ${got} · ${points}`
            : `🔮 ${got} · vince ${best.map((b) => name(b.member_id)).join(' e ')} (${formatGrade(best[0].grade)})`,
        })
      }
      // L'esito della scommessa dice già che l'esame è andato
      const betOnThis = items.some((i) => i.id === `bet:${e.id}:${currentAttempt(e)}`)
      if (e.done && recent(passedDay(e), 5) && !betOnThis) {
        items.push({ id: e.id, date: passedDay(e), owner: e.member_id, text: <>
          <b>{name(e.member_id)}</b> ha superato <b>{e.title}</b> 🎉
        </> })
      }
      // Un "non passato" compare solo se chi l'ha dato ha chiesto di essere consolato
      const comfort = e.attempts?.find((a) => a.console && recent(a.date, 3))
      if (comfort) {
        items.push({ id: `${e.id}:${comfort.date}`, date: comfort.date, owner: e.member_id, text: <>
          <b>{name(e.member_id)}</b> cerca consolazione dopo <b>{e.title}</b> 🍺
        </> })
      }
      return items
    })
    .filter((item) => !closed.includes(item.id))
    .sort((a, b) => b.date.localeCompare(a.date))

  // Ogni 3 secondi passa alla notizia dopo; con il dito sopra sta ferma
  const count = news.length
  useEffect(() => {
    if (count < 2 || held) return
    const next = setInterval(() => {
      const el = list.current
      el?.scrollTo?.({ left: ((page + 1) % count) * el.clientWidth, behavior: 'smooth' })
    }, 3000)
    return () => clearInterval(next)
  }, [page, held, count])

  if (news.length === 0) return null

  const closeAll = () => {
    const next = [...closed, ...news.map((n) => n.id)]
    localStorage.setItem(KEY, JSON.stringify(next))
    setClosed(next)
  }

  // Una pillola sola: le notizie si sfogliano di lato, la ✕ le chiude tutte
  return (
    <div className="news">
      <ul
        ref={list}
        onTouchStart={() => setHeld(true)}
        onTouchEnd={() => setHeld(false)}
        onTouchCancel={() => setHeld(false)}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}
      >
        {news.map(({ id, owner, text }) => {
          const m = members.get(owner)
          return (
            <li key={id} style={{ '--c': m?.color } as React.CSSProperties}>
              <span>
                {m?.emoji} {text}
              </span>
            </li>
          )
        })}
      </ul>
      {news.length > 1 && (
        <span className="news-count">
          {Math.min(page + 1, news.length)}/{news.length}
        </span>
      )}
      <button aria-label="Chiudi" onClick={closeAll}>
        ✕
      </button>
    </div>
  )
}
