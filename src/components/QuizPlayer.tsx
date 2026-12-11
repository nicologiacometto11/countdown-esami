import { useState } from 'react'
import type { QuizItem } from '../lib/types'

interface Props {
  questions: QuizItem[]
  /** risposte giuste, solo dopo un giro completo */
  onScore: (right: number) => void
}

export function QuizPlayer({ questions, onScore }: Props) {
  const all = () => questions.map((_, i) => i)
  const [round, setRound] = useState(all)
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrong, setWrong] = useState<number[]>([])

  const start = (next: number[]) => {
    setRound(next)
    setStep(0)
    setPicked(null)
    setWrong([])
  }

  if (step >= round.length) {
    return (
      <div className="quiz-end">
        <p className="score">
          {round.length - wrong.length} / {round.length}
        </p>
        {wrong.length > 0 ? (
          <button className="primary full" onClick={() => start(wrong)}>
            Rifai solo gli sbagliati
          </button>
        ) : (
          <p>Tutte giuste 🎉</p>
        )}
        <button className="chip" onClick={() => start(all())}>
          Rifai tutto
        </button>
      </div>
    )
  }

  const q = questions[round[step]]
  const last = step === round.length - 1

  const next = () => {
    if (last && round.length === questions.length) onScore(round.length - wrong.length)
    setStep(step + 1)
    setPicked(null)
  }

  return (
    <div className="quiz">
      <p className="muted small">
        Domanda {step + 1} di {round.length}
      </p>
      <p className="question">{q.domanda}</p>
      <div className="options">
        {q.opzioni.map((option, i) => (
          <button
            key={i}
            disabled={picked !== null}
            className={`option ${picked === null ? '' : i === q.giusta ? 'right' : i === picked ? 'wrong' : ''}`}
            onClick={() => {
              setPicked(i)
              if (i !== q.giusta) setWrong((w) => [...w, round[step]])
            }}
          >
            {option}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="explain" role="status">
          <b>{picked === q.giusta ? '✅ Giusto' : '❌ Sbagliato'}</b>
          <p>{q.spiegazione}</p>
          <button className="primary full" onClick={next}>
            {last ? 'Vedi il risultato' : 'Avanti'}
          </button>
        </div>
      )}
    </div>
  )
}
