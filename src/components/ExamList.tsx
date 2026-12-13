import { useState } from 'react'
import { countdownLabel, daysUntil, formatDate, monthYear, urgency } from '../lib/dates'
import { isExamType, isPartial, PASS } from '../lib/examType'
import { isPast, isUndated, undoLastAttempt } from '../lib/exams'
import { formatGrade } from '../lib/grades'
import type { ExamPatch } from '../lib/store'
import type { Bet, Exam, Member } from '../lib/types'
import { Bets } from './Bets'
import { ExamEditor, type ExamValues } from './ExamEditor'
import { CheckIcon, PencilIcon, TrashIcon, UndoIcon } from './Icons'
import { ResultForm } from './ResultForm'

interface Props {
  exams: Exam[]
  members: Map<string, Member>
  meId: string
  showPast: boolean
  hasGrades: boolean
  onResult: (e: Exam, patch: ExamPatch) => void
  hasAttempts?: boolean
  bets?: Bet[]
  /** assente finché le scommesse non sono disponibili sul database */
  onBet?: (e: Exam, grade: number) => void
  /** assente finché "Studia con l'AI" non è disponibile sul database */
  onStudy?: (e: Exam) => void
  /** quanti materiali di studio ci sono per quell'esame */
  materials?: (e: Exam) => number
  onEdit: (e: Exam, values: ExamValues) => unknown
  onDelete: (e: Exam) => void
}

export function ExamList({ exams, members, meId, showPast, hasGrades, onResult, onEdit, onDelete, hasAttempts, bets = [], onBet, onStudy, materials = () => 0 }: Props) {
  // Esame di cui si stanno inserendo CFU e voto
  const [passing, setPassing] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  // esame con Modifica ed Elimina aperti (dietro "⋯")
  const [menu, setMenu] = useState<string | null>(null)

  const toggle = (e: Exam) => {
    if (e.done) onResult(e, { done: false, cfu: e.cfu, grade: null })
    else if (!hasGrades) onResult(e, { done: true, cfu: null, grade: null })
    else setPassing(e.id)
  }

  // Due viste separate: i passati (dal più recente) oppure quelli ancora da dare
  const visible = exams.filter((e) => isPast(e) === showPast)
  if (showPast) visible.sort((a, b) => b.date.localeCompare(a.date))

  if (visible.length === 0) {
    return <p className="empty muted">{showPast ? 'Nessun esame passato, per ora.' : 'Nessun esame in arrivo. Beati voi 😎'}</p>
  }

  // Raggruppa per mese (i passati per anno)
  const groups = new Map<string, Exam[]>()
  // quelli con la data da decidere in fondo
  for (const e of [...visible].sort((a, b) => Number(isUndated(a)) - Number(isUndated(b)))) {
    const [y, m] = e.date.split('-').map(Number)
    const label = isUndated(e)
      ? 'Data da decidere'
      : showPast
        ? String(y)
        : new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(e)
  }

  return (
    <div className="exam-groups">
      {[...groups].map(([label, list]) => (
        <div key={label}>
          <h4 className="month">{label}</h4>
          <ul className="exam-list">
            {list.map((e) => {
              const m = members.get(e.member_id)
              const n = daysUntil(e.date)
              const mine = e.member_id === meId
              const undated = isUndated(e)
              // Nel riquadro: il conto alla rovescia, o il risultato se l'esame è passato
              const [big, small] = e.done
                ? e.grade
                  ? [formatGrade(e.grade), 'voto']
                  : ['✓', isPartial(e.notes) ? 'superato' : hasGrades ? 'idoneo' : 'passato']
                : showPast
                  ? ['…', 'in attesa']
                  : undated
                    ? ['?', 'data']
                    : n > 1
                      ? [n, 'giorni']
                      : ['', countdownLabel(n)]
              if (editing === e.id) {
                return (
                  <li key={e.id}>
                    <ExamEditor
                      heading="Modifica esame"
                      initial={e}
                      passed={e.done}
                      hasGrades={hasGrades}
                      onSave={async (values) => {
                        // Se non si salva, il modulo resta aperto con quello che hai scritto
                        if ((await onEdit(e, values)) !== false) setEditing(null)
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </li>
                )
              }
              return (
                <li
                  key={e.id}
                  className={`exam ${undated ? '' : urgency(n)} ${e.done ? 'done' : ''}`}
                  style={{ '--c': m?.color ?? '#888' } as React.CSSProperties}
                >
                  {mine && (
                    <button
                      className="more"
                      aria-label="Altre azioni"
                      aria-expanded={menu === e.id}
                      onClick={() => setMenu(menu === e.id ? null : e.id)}
                    >
                      ⋯
                    </button>
                  )}
                  <div className="countdown">
                    <span className="days">{big}</span>
                    <span className="label">{small}</span>
                    <span className="avatar-badge" aria-hidden="true">
                      {m?.emoji}
                    </span>
                  </div>
                  <div className="exam-body">
                    <div className="exam-title">{e.title}</div>
                    <div className="exam-meta">
                      <span className="who">
                        {m?.name ?? '?'}
                      </span>
                      <span>· {undated ? 'data da decidere' : showPast ? monthYear(e.date) : formatDate(e.date)}</span>
                      {/* "idoneo" è già scritto nel riquadro */}
                      {isExamType(e.notes) && !(e.done && e.notes === PASS) && <span>· {e.notes}</span>}
                      {!!e.cfu && !isPartial(e.notes) && <span>· {e.cfu} CFU</span>}
                    </div>
                    {!!e.attempts?.length && (
                      <div className="attempts">
                        {e.attempts.map((a) => (
                          <span key={a.date}>
                            ✗ {a.grade === null ? 'non passato' : `${formatGrade(a.grade)} rifiutato`} ·{' '}
                            {formatDate(a.date)}
                          </span>
                        ))}
                        {mine && !e.done && (
                          <button
                            className="undo-attempt"
                            onClick={() => onResult(e, undoLastAttempt(e))}
                          >
                            Annulla l’ultimo tentativo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {onBet && e.notes !== PASS && (
                    <Bets exam={e} bets={bets} members={members} meId={meId} onBet={(grade) => onBet(e, grade)} />
                  )}
                  {mine && (menu === e.id || e.done || (n <= 0 && !undated)) && (
                    <div className="exam-actions">
                      {/* Prima del giorno d'esame non c'è niente da segnare */}
                      {(e.done || (n <= 0 && !undated)) && (
                        <button
                          className="icon"
                          title={e.done ? 'Segna come da fare' : 'Passato! 🎉'}
                          onClick={() => toggle(e)}
                        >
                          {e.done ? <UndoIcon /> : <CheckIcon />}
                          {e.done ? 'Ripristina' : 'Superato'}
                        </button>
                      )}
                      {menu === e.id && (
                        <>
                          <button
                            className="icon"
                            title="Modifica"
                            onClick={() => {
                              setMenu(null)
                              setEditing(e.id)
                            }}
                          >
                            <PencilIcon />
                            Modifica
                          </button>
                          <button className="icon" title="Elimina" onClick={() => onDelete(e)}>
                            <TrashIcon />
                            Elimina
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {/* Si crea solo sui propri esami ancora da dare; altrove il pulsante c'è se esiste già qualcosa */}
                  {onStudy && ((mine && !showPast) || materials(e) > 0) && (
                    <button className="study-btn" onClick={() => onStudy(e)}>
                      {showPast
                        ? `🧠 Materiali di studio · ${materials(e)}`
                        : `🧠 Studia con l’AI${materials(e) > 0 ? ` · ${materials(e)} ${materials(e) === 1 ? 'materiale' : 'materiali'}` : ''}`}
                    </button>
                  )}
                  {passing === e.id && (
                    <ResultForm
                      exam={e}
                      canReject={hasAttempts}
                      onSave={(result) => {
                        onResult(e, result)
                        setPassing(null)
                      }}
                      onCancel={() => setPassing(null)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
