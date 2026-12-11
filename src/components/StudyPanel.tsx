import { useEffect, useRef, useState } from 'react'
import { formatDate, toDay } from '../lib/dates'
import { isPast } from '../lib/exams'
import { dueCards } from '../lib/leitner'
import { store } from '../lib/store'
import { parseAnswer } from '../lib/studyParse'
import { buildPrompt } from '../lib/studyPrompt'
import { examKey, KINDS } from '../lib/studySets'
import type { Card, Exam, MapData, Member, QuizItem, StudyKind, StudyProgress, StudySet } from '../lib/types'
import { useScrollLock } from '../lib/useScrollLock'
import { Flashcards } from './Flashcards'
import { MindMap } from './MindMap'
import { QuizPlayer } from './QuizPlayer'

const DRAFT = 'countdown-esami:ai-draft'
const COUNTS = [10, 15, 25]

/** Le scelte restano: su iPhone, andando su Claude e tornando, l'app può ripartire. */
function readDraft(): { kind: StudyKind; count: number; topic: string } {
  const start = { kind: 'quiz' as StudyKind, count: 10, topic: '' }
  try {
    const saved = { ...start, ...JSON.parse(localStorage.getItem(DRAFT) ?? '{}') }
    return saved.kind in KINDS ? saved : start
  } catch {
    return start
  }
}

interface Props {
  exam: Exam
  /** tutti gli esami: quelli con lo stesso nome condividono i materiali */
  exams: Exam[]
  members: Map<string, Member>
  meId: string
  /** materiali eliminati ma ancora annullabili */
  hidden: string[]
  onDelete: (set: StudySet) => void
  onClose: () => void
  /** dopo aver creato qualcosa: il conteggio sulle schede va aggiornato */
  onCreated?: () => void
  /** cambia quando arrivano dati nuovi: si ricarica l'elenco */
  version?: unknown
}

export function StudyPanel({ exam, exams, members, meId, hidden, onDelete, onClose, onCreated, version }: Props) {
  useScrollLock(true)
  const [sets, setSets] = useState<StudySet[]>([])
  const [progress, setProgress] = useState<Partial<Record<string, StudyProgress>>>({})
  const [open, setOpen] = useState<StudySet | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [draft, setDraft] = useState(readDraft)
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<'ok' | 'no' | null>(null)
  const [busy, setBusy] = useState(false)
  const promptBox = useRef<HTMLTextAreaElement>(null)

  // Si crea solo sui propri esami ancora da dare; altrimenti si usa quello che c'è
  const past = isPast(exam)
  const canCreate = exam.member_id === meId && !past
  const same = exams.filter((e) => examKey(e.title) === examKey(exam.title))
  const ids = same.map((e) => e.id).sort().join(',')

  useEffect(() => {
    let alive = true
    store.loadStudy(ids.split(','), meId).then(
      (study) => {
        if (!alive) return
        setSets(study.sets)
        setProgress(Object.fromEntries(study.progress.map((p) => [p.set_id, p])))
        setLoadError(null)
      },
      () => alive && setLoadError('Non riesco a caricare i materiali: controlla la connessione'),
    )
    return () => {
      alive = false
    }
  }, [ids, meId, version])

  const choose = (change: Partial<typeof draft>) => {
    const next = { ...draft, ...change }
    setDraft(next)
    setCopied(null)
    setError(null)
    try {
      localStorage.setItem(DRAFT, JSON.stringify(next))
    } catch {
      /* ignora */
    }
  }

  const prompt = buildPrompt({ ...draft, exam: exam.title })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied('ok')
    } catch {
      promptBox.current?.select()
      setCopied(document.execCommand?.('copy') ? 'ok' : 'no')
    }
  }

  const create = async () => {
    const parsed = parseAnswer(draft.kind, answer)
    if (!parsed.ok) return setError(parsed.error)
    setBusy(true)
    setError(null)
    try {
      const topic = draft.topic.trim() || null
      const title = draft.kind === 'map' ? (parsed.content as MapData).titolo : (topic ?? exam.title)
      const saved = await store.addStudySet({
        exam_id: exam.id,
        member_id: meId,
        kind: draft.kind,
        title,
        topic,
        content: parsed.content,
      })
      setSets((all) => [saved, ...all])
      setAnswer('')
      setNotice(parsed.notice)
      setOpen(saved)
      onCreated?.()
    } catch {
      setError('Non sono riuscito a salvare: controlla la connessione e tocca di nuovo Crea')
    } finally {
      setBusy(false)
    }
  }

  const save = (set: StudySet, change: Partial<StudyProgress>) => {
    setProgress((all) => ({
      ...all,
      [set.id]: { best_score: null, flashcard_state: {}, ...all[set.id], set_id: set.id, member_id: meId, ...change },
    }))
    store.saveProgress({ set_id: set.id, member_id: meId, ...change }).catch(() => setNotice('Progressi non salvati: sei senza rete?'))
  }

  const detail = (set: StudySet) => {
    const p = progress[set.id]
    if (set.kind === 'quiz') {
      const total = (set.content as QuizItem[]).length
      return p?.best_score != null ? `miglior punteggio ${p.best_score}/${total}` : `${total} ${total === 1 ? 'domanda' : 'domande'}`
    }
    if (set.kind === 'flashcards') {
      const total = (set.content as Card[]).length
      return `${total} ${total === 1 ? 'carta' : 'carte'} · da ripassare oggi ${dueCards(p?.flashcard_state ?? {}, total, toDay()).length}`
    }
    return 'mappa'
  }

  const visible = sets.filter((s) => !hidden.includes(s.id))

  return (
    <div className="sheet-back">
      <div className="sheet ai card" role="dialog" aria-modal="true" aria-label="Studia con l’AI">
        <div className="sheet-head">
          <h3>🧠 {open ? open.title : exam.title}</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>

        {notice && <p className="ai-notice">{notice}</p>}

        {open ? (
          <>
            <button
              className="link muted small"
              onClick={() => {
                setOpen(null)
                setNotice(null)
              }}
            >
              ← Torna ai materiali
            </button>
            {open.kind === 'quiz' && (
              <QuizPlayer
                key={open.id}
                questions={open.content as QuizItem[]}
                onScore={(right) => {
                  if (right > (progress[open.id]?.best_score ?? -1)) save(open, { best_score: right })
                }}
              />
            )}
            {open.kind === 'flashcards' && (
              <Flashcards
                key={open.id}
                cards={open.content as Card[]}
                initial={progress[open.id]?.flashcard_state ?? {}}
                onState={(flashcard_state) => save(open, { flashcard_state })}
              />
            )}
            {open.kind === 'map' && <MindMap key={open.id} map={open.content as MapData} />}
          </>
        ) : (
          <>
            {loadError && <p className="error small">{loadError}</p>}
            {visible.length > 0 && (
              <ul className="sets">
                {visible.map((s) => (
                  <li key={s.id}>
                    <button
                      className="set"
                      onClick={() => {
                        setNotice(null)
                        setOpen(s)
                      }}
                    >
                      <span aria-hidden="true">{KINDS[s.kind].icon}</span>
                      <span>
                        <b>{s.title}</b>
                        <small>
                          {members.get(s.member_id)?.name ?? '?'} · {formatDate(toDay(new Date(s.created_at)))} · {detail(s)}
                        </small>
                      </span>
                    </button>
                    {s.member_id === meId && (
                      <button className="set-delete" aria-label={`Elimina ${s.title}`} onClick={() => onDelete(s)}>
                        🗑️
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {!canCreate ? (
              <p className="muted small">
                {visible.length === 0 && 'Qui non c’è ancora niente. '}
                {past
                  ? 'Esame passato: i materiali restano, ma non se ne creano di nuovi.'
                  : `Li crea ${members.get(exam.member_id)?.name ?? 'chi ha l’esame'} da questo esame.`}
              </p>
            ) : (
              <>
                <h4>1. Cosa vuoi creare</h4>
                <div className="chips">
                  {(Object.keys(KINDS) as StudyKind[]).map((kind) => (
                    <button
                      key={kind}
                      className={`chip ${draft.kind === kind ? 'active' : ''}`}
                      aria-pressed={draft.kind === kind}
                      onClick={() => choose({ kind })}
                    >
                      {KINDS[kind].icon} {KINDS[kind].label}
                    </button>
                  ))}
                </div>
                {draft.kind !== 'map' && (
                  <div className="chips">
                    {COUNTS.map((count) => (
                      <button
                        key={count}
                        className={`chip ${draft.count === count ? 'active' : ''}`}
                        aria-pressed={draft.count === count}
                        onClick={() => choose({ count })}
                      >
                        {count} {draft.kind === 'quiz' ? 'domande' : 'carte'}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  aria-label="Argomento o capitolo (facoltativo)"
                  placeholder="Argomento o capitolo (facoltativo)"
                  maxLength={80}
                  value={draft.topic}
                  onChange={(e) => choose({ topic: e.target.value })}
                />

                <h4>2. Copia il prompt</h4>
                <p className="muted small">Incollalo in Claude o ChatGPT e allega il PDF dei tuoi appunti.</p>
                <textarea ref={promptBox} aria-label="Prompt da copiare" readOnly rows={5} value={prompt} />
                <button className="primary full" onClick={copy}>
                  {copied === 'ok' ? 'Copiato ✓' : 'Copia'}
                </button>
                {copied === 'no' && <p className="small">Tieni premuto sul testo qui sopra e scegli Copia.</p>}

                <h4>3. Incolla la risposta</h4>
                <textarea
                  aria-label="Incolla qui la risposta"
                  placeholder="Incolla qui la risposta"
                  rows={5}
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value)
                    setError(null)
                  }}
                />
                {error && (
                  <div role="alert">
                    <p className="error small">{error}</p>
                    <button className="chip" onClick={copy}>
                      Copia di nuovo il prompt
                    </button>
                  </div>
                )}
                <button className="primary full" disabled={busy || !answer.trim()} onClick={create}>
                  Crea
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
