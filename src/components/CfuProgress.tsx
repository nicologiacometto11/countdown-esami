import { useState } from 'react'

const KEY = 'countdown-esami:degree-cfu'
const DEFAULT = 180

const readTotal = () => Number(localStorage.getItem(KEY)) || DEFAULT

/**
 * Avanzamento verso la laurea: una linea sottile sotto il nome.
 * Toccando i numeri si cambia il totale del corso, salvato su questo dispositivo.
 */
export function CfuProgress({ cfu }: { cfu: number }) {
  const [text, setText] = useState(() => String(readTotal()))
  const [editing, setEditing] = useState(false)
  const total = Number(text) || DEFAULT
  const percent = Math.min(100, Math.round((cfu / total) * 100))

  return (
    <div className="progress">
      <div className="bar" role="progressbar" aria-valuenow={cfu} aria-valuemax={total}>
        <div style={{ width: `${percent}%` }} />
      </div>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setEditing(false)
          }}
        >
          <label>
            CFU del corso
            <input
              autoFocus
              aria-label="CFU totali del corso"
              inputMode="numeric"
              maxLength={3}
              value={text}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '')
                setText(v)
                if (Number(v)) localStorage.setItem(KEY, v)
              }}
              onBlur={() => {
                setText(String(readTotal()))
                setEditing(false)
              }}
            />
          </label>
        </form>
      ) : (
        <button className="progress-label" onClick={() => setEditing(true)}>
          {cfu} / {total} CFU · {percent}%
        </button>
      )}
    </div>
  )
}
