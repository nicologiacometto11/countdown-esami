import { useEffect } from 'react'
import { monthYear } from '../lib/dates'
import { isPartial } from '../lib/examType'
import { academicYear, career, formatAverage, formatGrade } from '../lib/grades'
import type { Exam } from '../lib/types'
import { useScrollLock } from '../lib/useScrollLock'

interface Props {
  /** i miei esami */
  exams: Exam[]
  cfu: number
  total: number
  /** testo del campo "CFU totali del corso" */
  text: string
  onTotal: (v: string) => void
  onClose: () => void
}

export function Libretto({ exams, cfu, total, text, onTotal, onClose }: Props) {
  useScrollLock(true)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const passed = exams.filter((e) => e.done && !isPartial(e.notes)).sort((a, b) => b.date.localeCompare(a.date))
  const years = new Map<string, Exam[]>()
  for (const e of passed) {
    const year = academicYear(e.date)
    years.set(year, [...(years.get(year) ?? []), e])
  }
  const { average } = career(exams)

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet card" role="dialog" aria-modal="true" aria-label="Libretto">
        <div className="sheet-head">
          <h3>🎓 Libretto</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="totals">
          <div>
            <b>{cfu}</b> CFU fatti
          </div>
          <div>
            <b>{Math.max(0, total - cfu)}</b> alla laurea
          </div>
          <div>
            <b>{average === null ? '–' : formatAverage(average)}</b> media
          </div>
        </div>

        {years.size === 0 && <p className="muted small">Qui compaiono gli esami superati.</p>}
        {[...years].map(([year, list]) => (
          <section key={year}>
            <h4 className="month">
              {year} · {list.reduce((s, e) => s + (e.cfu ?? 0), 0)} CFU
            </h4>
            <ul className="record">
              {list.map((e) => (
                <li key={e.id}>
                  <span>
                    {e.title}
                    <small>
                      {monthYear(e.date)} · {e.cfu ? `${e.cfu} CFU` : 'CFU da inserire'}
                    </small>
                  </span>
                  <b>{e.grade ? formatGrade(e.grade) : '✓'}</b>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <label className="degree">
          CFU totali del corso
          <input
            aria-label="CFU totali del corso"
            inputMode="numeric"
            maxLength={3}
            value={text}
            onChange={(e) => onTotal(e.target.value.replace(/\D/g, ''))}
          />
        </label>
      </div>
    </div>
  )
}
