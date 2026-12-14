import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarButton } from './components/CalendarButton'
import { CfuProgress } from './components/CfuProgress'
import { ExamForm } from './components/ExamForm'
import { ExamList } from './components/ExamList'
import { Help } from './components/Help'
import { Home } from './components/Home'
import { GroupNews } from './components/GroupNews'
import { HowDidItGo } from './components/HowDidItGo'
import { Leaderboard, type MemberStats } from './components/Leaderboard'
import { Notifications } from './components/Notifications'
import { Onboarding } from './components/Onboarding'
import { PeopleFilter } from './components/PeopleFilter'
import { PinGate } from './components/PinGate'
import { StudyPanel } from './components/StudyPanel'
import { StudyCard } from './components/StudyCard'
import { StudyHistory } from './components/StudyHistory'
import { StudyingNow } from './components/StudyingNow'
import { useUndo } from './components/UndoBar'
import { WeekWinner } from './components/WeekWinner'
import { bestStreak, computeStreak, toDay, weekStart } from './lib/dates'
import { betPoints, currentAttempt } from './lib/bets'
import { isUpcoming } from './lib/exams'
import { describeChange, previousValues } from './lib/changes'
import { career } from './lib/grades'
import { readSnapshot, saveSnapshot } from './lib/offline'
import { createPush } from './lib/push'
import { examKey } from './lib/studySets'
import { cleanTitle } from './lib/title'
import { getMe, setMe, store, type ExamPatch } from './lib/store'
import { capMinutes, lastWeekWinners } from './lib/study'
import type { Exam, Snapshot, StudySet } from './lib/types'

type Tab = 'oggi' | 'esami' | 'classifica'

const TABS: [Tab, string, string][] = [
  ['oggi', '🏠', 'Oggi'],
  ['esami', '🗓️', 'Esami'],
  ['classifica', '🏆', 'Classifica'],
]

// Fuori dal componente: devono restare le stesse funzioni a ogni render
const hasPin = (id: string) => store.hasPin(id)
const enterPin = (id: string, pin: string) => store.enterPin(id, pin)
const push = createPush(store)

export default function App() {
  // Si parte dall'ultima copia salvata: l'app si apre subito, anche senza rete
  const [loaded, setData] = useState<Snapshot | null>(readSnapshot)
  // Se il telefono sa già di essere senza rete lo si dice subito, senza aspettare i tentativi
  const [offline, setOffline] = useState(() => !navigator.onLine && !!readSnapshot())
  // Esami eliminati ma ancora annullabili: spariti dalla vista, non ancora dal database
  const [deleting, setDeleting] = useState<string[]>([])
  const data = useMemo(
    () =>
      loaded && {
        ...loaded,
        // I nomi si mostrano in ordine anche per gli esami salvati prima
        exams: loaded.exams
          .filter((e) => !deleting.includes(e.id))
          .map((e) => ({ ...e, title: cleanTitle(e.title) || e.title })),
      },
    [loaded, deleting],
  )
  const { show, bar } = useUndo()
  const [meId, setMeId] = useState<string | null>(getMe())
  // Profilo scelto ma in attesa del PIN
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('oggi')
  const [filter, setFilter] = useState<string>('all')
  const [showPast, setShowPast] = useState(false)
  // Esame di cui è aperto "Studia con l'AI"
  const [studying, setStudying] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const fresh = await store.load()
      setData(fresh)
      saveSnapshot(fresh)
      setOffline(false)
      setError(null)
    } catch (e) {
      // Senza rete si va avanti con la copia salvata. Un errore del database ha un codice
      // e va detto: non è "sei offline"
      if (readSnapshot() && !(e as { code?: string }).code) setOffline(true)
      else setError(e instanceof Error ? e.message : 'Errore di connessione')
    }
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener('online', refresh)
    const unsubscribe = store.subscribe(refresh)
    return () => {
      window.removeEventListener('online', refresh)
      unsubscribe()
    }
  }, [refresh])

  /** false = non salvato: chi chiama tiene da parte quello che l'utente ha scritto */
  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      await refresh()
      return true
    } catch (e) {
      setError(
        !navigator.onLine
          ? 'Sei offline: la modifica non è stata salvata'
          : e instanceof Error ? e.message : 'Qualcosa è andato storto',
      )
      return false
    }
  }

  const removeExam = (e: Exam) => {
    setDeleting((ids) => [...ids, e.id])
    const restore = () => setDeleting((ids) => ids.filter((id) => id !== e.id))
    show({
      message: `"${e.title}" eliminato`,
      undo: restore,
      commit: () => run(() => store.deleteExam(e.id)).then(restore),
    })
  }

  const removeSet = (set: StudySet) => {
    setDeleting((ids) => [...ids, set.id])
    const restore = () => setDeleting((ids) => ids.filter((id) => id !== set.id))
    show({
      message: `"${set.title}" eliminato`,
      undo: restore,
      commit: () => run(() => store.deleteStudySet(set.id)).then(restore),
    })
  }

  const changeExam = async (e: Exam, patch: ExamPatch) => {
    const message = describeChange(e, patch)
    const previous = previousValues(e, patch)
    const saved = await run(() => store.updateExam(e.id, patch))
    if (saved && message) show({ message, undo: () => run(() => store.updateExam(e.id, previous)) })
    return saved
  }

  const changeStudy = async (memberId: string, day: string, minutes: number | null) => {
    const before = data?.logs.find((l) => l.member_id === memberId && l.day === day)?.minutes
    const set = (m: number | null | undefined) =>
      run(() => (m == null ? store.unlogStudy(memberId, day) : store.logStudy(memberId, day, m)))
    const saved = await set(minutes)
    if (saved) show({ message: minutes === null ? 'Studio tolto' : 'Studio segnato', undo: () => set(before) })
    return saved
  }

  const membersById = useMemo(
    () => new Map((data?.members ?? []).map((m) => [m.id, m] as const)),
    [data],
  )
  const me = membersById.get(pickedId ?? meId ?? '')

  const stats: MemberStats[] = useMemo(() => {
    if (!data) return []
    const today = toDay()
    const monday = weekStart(today)
    const points = betPoints(data.exams, data.bets ?? [])
    return data.members.map((member) => {
      const mine = data.logs.filter((l) => l.member_id === member.id)
      const days = new Set(mine.filter((l) => l.minutes > 0).map((l) => l.day))
      const upcoming = data.exams.filter(
        (e) => e.member_id === member.id && isUpcoming(e, today),
      )
      return {
        member,
        days,
        streak: computeStreak(days, today),
        best: bestStreak(days),
        weekMinutes: mine.filter((l) => l.day >= monday && l.day <= today).reduce((s, l) => s + capMinutes(l.minutes), 0),
        nextExam: upcoming[0],
        upcomingCount: upcoming.length,
        betPoints: points.get(member.id) ?? 0,
        ...career(data.exams.filter((e) => e.member_id === member.id)),
      }
    })
  }, [data])

  if (!data) {
    return (
      <div className="loading">
        {error ? <p className="error">⚠️ {error}</p> : <p className="muted">Caricamento…</p>}
      </div>
    )
  }

  if (!me) {
    return (
      <Onboarding
        members={data.members}
        onPick={setPickedId}
        onCreate={async (m) => {
          const created = await store.addMember(m)
          await refresh()
          setPickedId(created.id)
        }}
      />
    )
  }

  const myStats = stats.find((s) => s.member.id === me.id)
  const filtered: Exam[] =
    filter === 'all' ? data.exams : data.exams.filter((e) => e.member_id === filter)

  const studyExam = data.exams.find((e) => e.id === studying)
  // Materiali per nome d'esame (quelli appena eliminati non contano più)
  const titles = new Map(data.exams.map((e) => [e.id, examKey(e.title)]))
  const counts = new Map<string, number>()
  for (const set of data.studySets ?? []) {
    const key = titles.get(set.exam_id)
    if (key && !deleting.includes(set.id)) counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  // Serve almeno un'altra persona, se no non è una gara
  const winners =
    data.members.length > 1 ? lastWeekWinners(data.logs, data.members.map((m) => m.id), toDay()) : null

  const goTo = (next: Tab) => {
    setTab(next)
    window.scrollTo?.(0, 0)
  }
  // Da "Oggi" si arriva agli esami in arrivo di tutti, qualunque cosa si stesse guardando prima
  const seeExams = () => {
    setShowPast(false)
    setFilter('all')
    goTo('esami')
  }
  const onStudy = data.hasStudy ? (e: Exam) => setStudying(e.id) : undefined
  const materials = (e: Exam) => counts.get(examKey(e.title)) ?? 0

  const app = (
    <div className="app" style={{ '--me': me.color } as React.CSSProperties}>
      <header className="top">
        <div className="hello">
          <h1>{tab === 'oggi' ? `Ciao ${me.name}` : TABS.find((t) => t[0] === tab)![2]}</h1>
          <span className="muted small">
            {new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}
            {store.mode === 'demo' && ' · demo'}
          </span>
        </div>
        <div className="top-actions">
          <Help />
          <button
            className="me-btn"
            title="Cambia persona"
            aria-label={`${me.name}: cambia persona`}
            onClick={() => {
              setMe(null)
              setMeId(null)
            }}
          >
            {me.emoji}
          </button>
        </div>
      </header>

      {offline && <p className="offline">📴 Sei offline: questi sono gli ultimi dati salvati</p>}

      {error && (
        <p className="error banner" onClick={() => setError(null)}>
          ⚠️ {error}
        </p>
      )}

      {tab === 'oggi' && (
        <Home
          me={me}
          exams={data.exams}
          members={membersById}
          stats={stats}
          onStudy={onStudy}
          materials={materials}
          onExams={seeExams}
          onBoard={() => goTo('classifica')}
          alerts={
            <>
              <StudyingNow studying={data.studying ?? []} members={membersById} meId={me.id} />
              <GroupNews key={`news-${me.id}`} exams={data.exams} bets={data.bets} members={membersById} meId={me.id} />
              <HowDidItGo
                exams={data.exams.filter((e) => e.member_id === me.id)}
                hasGrades={data.hasGrades}
                hasAttempts={data.hasAttempts}
                onUpdate={changeExam}
                onDelete={removeExam}
              />
            </>
          }
          study={
            <>
              <StudyCard
                key={`study-${me.id}`}
                me={me}
                logs={data.logs}
                streak={myStats?.streak ?? 0}
                onLog={(day, min) => changeStudy(me.id, day, min)}
                onUnlog={(day) => changeStudy(me.id, day, null)}
                onStudying={async (since) => {
                  await store.setStudying(me.id, since)
                  await refresh()
                }}
              />
              <StudyHistory key={`history-${me.id}`} logs={data.logs.filter((l) => l.member_id === me.id)} color={me.color} />
              {winners && (
                <WeekWinner winners={winners} members={membersById} meId={me.id} onOpen={() => goTo('classifica')} />
              )}
              <Notifications key={`push-${me.id}`} memberId={me.id} push={push} />
            </>
          }
          progress={
            data.hasGrades && (
              <CfuProgress key={`cfu-${me.id}`} cfu={myStats?.cfu ?? 0} exams={data.exams.filter((e) => e.member_id === me.id)} />
            )
          }
        />
      )}

      {tab === 'esami' && (
        <>
          <ExamForm
            hasGrades={data.hasGrades}
            onAdd={(exam) => {
              // Mostra la vista in cui finisce l'esame appena aggiunto
              setShowPast(exam.done)
              if (filter !== me.id) setFilter('all')
              return run(() => store.addExam({ ...exam, member_id: me.id }))
            }}
          />

          <PeopleFilter members={data.members} value={filter} onChange={setFilter} />

          <div className="list-head">
            <button
              className={`chip past-toggle ${showPast ? 'active' : ''}`}
              aria-pressed={showPast}
              onClick={() => setShowPast(!showPast)}
            >
              🕘 Passati
            </button>
          </div>

          <ExamList
            exams={filtered}
            members={membersById}
            meId={me.id}
            showPast={showPast}
            hasGrades={data.hasGrades}
            hasAttempts={data.hasAttempts}
            bets={data.bets}
            onBet={
              data.hasBets
                ? (e, grade) =>
                    run(() => store.placeBet({ exam_id: e.id, member_id: me.id, attempt: currentAttempt(e), grade }))
                : undefined
            }
            onStudy={onStudy}
            materials={materials}
            onResult={changeExam}
            onEdit={(e, values) => run(() => store.updateExam(e.id, values))}
            onDelete={removeExam}
          />

          <CalendarButton exams={data.exams.filter((e) => e.member_id === me.id)} />
        </>
      )}

      {tab === 'classifica' && <Leaderboard stats={stats} meId={me.id} />}

      {studyExam && (
        <StudyPanel
          key={studyExam.id}
          exam={studyExam}
          exams={data.exams}
          members={membersById}
          meId={me.id}
          hidden={deleting}
          onDelete={removeSet}
          onCreated={refresh}
          onClose={() => setStudying(null)}
          version={loaded}
        />
      )}

      <nav
        className="tabbar"
        aria-label="Sezioni"
        style={{ '--tab': TABS.findIndex(([id]) => id === tab) } as React.CSSProperties}
      >
        {TABS.map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => goTo(id)}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>

      {bar}

      {store.mode === 'demo' && (
        <footer className="muted tiny">Modalità demo: i dati restano su questo dispositivo.</footer>
      )}
    </div>
  )

  return (
    <PinGate
      key={me.id}
      member={me}
      remembered={pickedId === null}
      hasPin={hasPin}
      enterPin={enterPin}
      onEnter={() => {
        setMe(me.id)
        setMeId(me.id)
        setPickedId(null)
      }}
      onCancel={() => {
        setMe(null)
        setMeId(null)
        setPickedId(null)
      }}
    >
      {app}
    </PinGate>
  )
}
