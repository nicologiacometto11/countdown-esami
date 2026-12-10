import { useState } from 'react'

const KEY = 'countdown-esami:degree-cfu'
const DEFAULT = 180

const readTotal = () => Number(localStorage.getItem(KEY)) || DEFAULT

/** Avanzamento verso la laurea. Il totale del corso è salvato su questo dispositivo. */
export function CfuProgress({ cfu }: { cfu: number }) {
  const [text, setText] = useState(() => String(readTotal()))
  const total = Number(text) || DEFAULT
  const percent = Math.min(100, Math.round((cfu / total) * 100))

  return (
    <section className="card progress">
      <div className="progress-head">
        <span>
          🎓 <b>{cfu}</b> CFU su{' '}
          <input
            aria-label="CFU totali del corso"
            inputMode="numeric"
            maxLength={3}
            value={text}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '')
              setText(v)
              if (Number(v)) localStorage.setItem(KEY, v)
            }}
          />
        </span>
        <b>{percent}%</b>
      </div>
      <div className="bar" role="progressbar" aria-valuenow={cfu} aria-valuemax={total}>
        <div style={{ width: `${percent}%` }} />
      </div>
    </section>
  )
}
