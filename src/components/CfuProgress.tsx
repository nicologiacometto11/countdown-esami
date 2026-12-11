import { useCallback, useState } from 'react'
import type { Exam } from '../lib/types'
import { Libretto } from './Libretto'

const KEY = 'countdown-esami:degree-cfu'
const DEFAULT = 180

const readTotal = () => Number(localStorage.getItem(KEY)) || DEFAULT

/**
 * Avanzamento verso la laurea, sopra il prossimo esame. Toccandolo si apre il libretto,
 * dove si cambia anche il totale del corso (salvato su questo dispositivo).
 */
export function CfuProgress({ cfu, exams }: { cfu: number; exams: Exam[] }) {
  const [text, setText] = useState(() => String(readTotal()))
  const [open, setOpen] = useState(false)
  const total = Number(text) || readTotal()
  const percent = Math.min(100, Math.round((cfu / total) * 100))

  const close = useCallback(() => {
    setText(String(readTotal()))
    setOpen(false)
  }, [])

  return (
    <>
      <button className="progress" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="progress-label">
          {cfu} / {total} CFU · {percent}%
        </span>
        <span className="progress-more" aria-hidden="true">
          Libretto ›
        </span>
        <span className="bar" role="progressbar" aria-valuenow={cfu} aria-valuemax={total}>
          <span style={{ width: `${percent}%` }} />
        </span>
      </button>
      {open && (
        <Libretto
          exams={exams}
          cfu={cfu}
          total={total}
          text={text}
          onTotal={(v) => {
            setText(v)
            if (Number(v)) localStorage.setItem(KEY, v)
          }}
          onClose={close}
        />
      )}
    </>
  )
}
