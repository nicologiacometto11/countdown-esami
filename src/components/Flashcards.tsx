import { useState } from 'react'
import { toDay } from '../lib/dates'
import { dueCards, grade } from '../lib/leitner'
import type { Card, CardState } from '../lib/types'

interface Props {
  cards: Card[]
  initial: CardState
  onState: (state: CardState) => void
}

export function Flashcards({ cards, initial, onState }: Props) {
  const today = toDay()
  const [state, setState] = useState(initial)
  const [queue, setQueue] = useState(() => dueCards(initial, cards.length, today))
  // ripasso fuori programma: sapere una carta in anticipo non la fa salire
  const [extra, setExtra] = useState(false)
  const [flipped, setFlipped] = useState(false)

  const answer = (knew: boolean) => {
    const [card, ...rest] = queue
    if (!(extra && knew)) {
      const next = grade(state, card, knew, today)
      setState(next)
      onState(next)
    }
    setQueue(knew ? rest : [...rest, card])
    setFlipped(false)
  }

  const counter = <p className="muted small">Da ripassare oggi: {dueCards(state, cards.length, today).length}</p>

  if (queue.length === 0) {
    return (
      <div className="quiz-end">
        {counter}
        <p>Per oggi hai finito 🎉</p>
        <button
          className="chip"
          onClick={() => {
            setExtra(true)
            setQueue(cards.map((_, i) => i))
          }}
        >
          Ripassa tutte lo stesso
        </button>
      </div>
    )
  }

  const card = cards[queue[0]]
  return (
    <div className="cards">
      {counter}
      <button className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(!flipped)}>
        <span key={`${queue[0]}-${flipped}`}>{flipped ? card.retro : card.fronte}</span>
        <small>{flipped ? 'risposta' : 'tocca per girare'}</small>
      </button>
      {flipped && (
        <div className="verdict">
          <button className="chip no" onClick={() => answer(false)}>
            Non la sapevo
          </button>
          <button className="chip yes" onClick={() => answer(true)}>
            La sapevo
          </button>
        </div>
      )}
    </div>
  )
}
