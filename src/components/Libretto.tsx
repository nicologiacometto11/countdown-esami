import { useEffect } from 'react'
import { monthYear } from '../lib/dates'
import { isPartial } from '../lib/examType'
import { academicYear, career, degreeMark, formatAverage, formatGrade, LODE } from '../lib/grades'
import type { Exam } from '../lib/types'
import { useScrollLock } from '../lib/useScrollLock'
import { useSwipeClose } from '../lib/useSwipeClose'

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
  const sheet = useSwipeClose<HTMLDivElement>(onClose)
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
  const mark = degreeMark(exams)
  const percent = Math.min(100, Math.round((cfu / total) * 100))
  const left = Math.max(0, total - cfu)

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className="sheet card libretto" role="dialog" aria-modal="true" aria-label="Libretto">
        <div className="grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h3>Libretto</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" />
            {percent > 0 && <circle className="ring-done" cx="60" cy="60" r="52" pathLength="100" strokeDasharray={`${percent} 100`} />}
          </svg>
          <div>
            <b>{percent}%</b>
            <span>
              {cfu} di {total} CFU
            </span>
          </div>
        </div>
        <p className="ring-left">{left ? `Ne mancano ${left} alla laurea` : 'Hai tutti i CFU 🎉'}</p>

        <div className="totals">
          <div>
            <b>{average === null ? '–' : formatAverage(average)}</b> media
          </div>
          <div>
            <b>{mark ? formatAverage(mark.base) : '–'}</b> base di laurea
          </div>
          <div>
            <b>{passed.length}</b> {passed.length === 1 ? 'esame' : 'esami'}
          </div>
        </div>

        {mark && <p className="ring-left">Con la discussione (max 5 punti) arrivi a {formatAverage(mark.max)}</p>}

        {years.size === 0 && <p className="muted small">Qui compaiono gli esami superati.</p>}
        {[...years].map(([year, list]) => {
          const mean = career(list).average
          return (
            <section key={year}>
              <div className="year">
                <h4>
                  {year} · {list.reduce((s, e) => s + (e.cfu ?? 0), 0)} CFU
                </h4>
                {mean !== null && <span>media {formatAverage(mean)}</span>}
              </div>
              <ul className="record">
                {list.map((e) => (
                  <li key={e.id}>
                    <b className={e.grade === LODE ? 'grade lode' : e.grade ? 'grade' : 'grade pass'}>
                      {e.grade ? formatGrade(e.grade) : '✓'}
                    </b>
                    <span>
                      {e.title}
                      <small>
                        {monthYear(e.date)} · {e.cfu ? `${e.cfu} CFU` : 'CFU da inserire'}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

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
