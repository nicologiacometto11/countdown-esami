import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cleanContent } from './studyParse'
import type { Bet, Exam, Member, Snapshot, StudyLog, Studying, StudyProgress, StudySet } from './types'

export type ExamResult = Pick<Exam, 'done' | 'cfu' | 'grade'>
export type ExamPatch = Partial<Omit<Exam, 'id' | 'member_id'>>
export type PinResult = 'ok' | 'wrong' | 'locked'

export interface Store {
  mode: 'supabase' | 'demo'
  load(): Promise<Snapshot>
  addMember(m: Omit<Member, 'id'>): Promise<Member>
  /** null = PIN non disponibile (supabase/pin.sql non ancora eseguito) */
  hasPin(memberId: string): Promise<boolean | null>
  /** Controlla il PIN; se il profilo non ne ha ancora uno, salva questo */
  enterPin(memberId: string, pin: string): Promise<PinResult>
  addExam(e: Omit<Exam, 'id'>): Promise<void>
  updateExam(id: string, patch: ExamPatch): Promise<void>
  deleteExam(id: string): Promise<void>
  /** Una scommessa a testa per tentativo: rifarla la sostituisce */
  placeBet(bet: Omit<Bet, 'id'>): Promise<void>
  logStudy(memberId: string, day: string, minutes: number): Promise<void>
  unlogStudy(memberId: string, day: string): Promise<void>
  /** Timer acceso dall'istante `since`; null = fermo */
  setStudying(memberId: string, since: number | null): Promise<void>
  /** Materiali di studio di questi esami, con i progressi di chi guarda. Si scaricano solo quando servono */
  loadStudy(examIds: string[], memberId: string): Promise<{ sets: StudySet[]; progress: StudyProgress[] }>
  addStudySet(set: Omit<StudySet, 'id' | 'created_at'>): Promise<StudySet>
  deleteStudySet(id: string): Promise<void>
  /** Aggiorna solo i campi passati */
  saveProgress(p: Pick<StudyProgress, 'set_id' | 'member_id'> & Partial<StudyProgress>): Promise<void>
  /** false finché supabase/notifiche.sql non è stato eseguito */
  pushReady(): Promise<boolean>
  savePush(memberId: string, sub: PushSubscriptionJSON): Promise<void>
  deletePush(endpoint: string): Promise<void>
  testPush(endpoint: string): Promise<void>
  /** Chiama cb quando i dati cambiano (anche da altri dispositivi). Ritorna l'unsubscribe. */
  subscribe(cb: () => void): () => void
}

/** Un materiale rovinato si salta invece di rompere il pannello. */
function readable(sets: StudySet[]): StudySet[] {
  return sets.flatMap((s) => {
    const content = cleanContent(s.kind, s.content)
    return content ? [{ ...s, content }] : []
  })
}

/* ---------------- Supabase (dati condivisi tra tutti) ---------------- */

export function supabaseStore(client: SupabaseClient): Store {
  const check = <T>(res: { data: T; error: { message: string; code?: string } | null }): T => {
    if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code })
    return res.data
  }

  /**
   * Supabase restituisce al massimo 1000 righe per richiesta: scarica a pagine fino in fondo.
   * L'ordine per created_at + id tiene le pagine stabili: le righe nuove finiscono in coda.
   */
  const loadAll = async <T>(table: string, columns: string): Promise<T[]> => {
    const rows: T[] = []
    for (;;) {
      const res = await client
        .from(table)
        .select(columns, { count: 'exact' })
        .order('created_at')
        .order('id')
        .range(rows.length, rows.length + 999)
      const page = check(res) as T[]
      rows.push(...page)
      if (page.length === 0 || rows.length >= (res.count ?? 0)) return rows
    }
  }

  const BASE = 'id,member_id,title,date,notes,done'
  let hasGrades = true
  let hasAttempts = true

  /** Le colonne dipendono da quali file SQL sono già stati eseguiti: si prova dalla più completa. */
  const loadExams = async () => {
    const levels = [`${BASE},cfu,grade,attempts,passed_at`, `${BASE},cfu,grade,attempts`, `${BASE},cfu,grade`, BASE]
    for (let i = 0; ; i++) {
      try {
        const exams = await loadAll<Exam>('exams', levels[i])
        hasAttempts = i <= 1
        hasGrades = i <= 2
        return exams
      } catch (e) {
        // 42703 = colonna inesistente
        if ((e as { code?: string }).code !== '42703' || i === levels.length - 1) throw e
      }
    }
  }

  const loadBets = async () => {
    try {
      return { hasBets: true, bets: await loadAll<Bet>('bets', 'id,exam_id,member_id,attempt,grade') }
    } catch (e) {
      // la tabella non esiste ancora
      if (!['PGRST205', '42P01'].includes((e as { code?: string }).code ?? '')) throw e
      return { hasBets: false, bets: [] as Bet[] }
    }
  }

  const SET_COLUMNS = 'id,exam_id,member_id,kind,title,topic,content,created_at'

  /** Solo quali materiali ci sono: il contenuto può essere pesante e si scarica aprendoli. */
  const loadStudyIndex = async () => {
    try {
      return { hasStudy: true, studySets: await loadAll<Pick<StudySet, 'id' | 'exam_id'>>('study_sets', 'id,exam_id') }
    } catch (e) {
      // la tabella non esiste ancora
      if (!['PGRST205', '42P01'].includes((e as { code?: string }).code ?? '')) throw e
      return { hasStudy: false, studySets: [] }
    }
  }

  const loadStudying = async () => {
    const res = await client.from('studying').select('member_id,started_at')
    // la tabella non esiste ancora
    if (['PGRST205', '42P01'].includes(res.error?.code ?? '')) return []
    return check(res) as Studying[]
  }

  return {
    mode: 'supabase',
    async pushReady() {
      const res = await client.rpc('push_ready')
      if (res.error?.code === 'PGRST202') return false
      return check(res) as boolean
    },
    async savePush(memberId, sub) {
      check(await client.rpc('save_push', { p_member: memberId, p_endpoint: sub.endpoint, p_p256dh: sub.keys?.p256dh, p_auth: sub.keys?.auth }))
    },
    async deletePush(endpoint) {
      check(await client.rpc('delete_push', { p_endpoint: endpoint }))
    },
    async testPush(endpoint) {
      const { error } = await client.functions.invoke('notifiche', { body: { test: endpoint } })
      if (error) throw error
    },
    async load() {
      const [members, exams, logs, social, study, studying] = await Promise.all([
        loadAll<Member>('members', 'id,name,emoji,color'),
        loadExams(),
        loadAll<StudyLog>('study_logs', 'id,member_id,day,minutes'),
        loadBets(),
        loadStudyIndex(),
        loadStudying(),
      ])
      exams.sort((a, b) => a.date.localeCompare(b.date))
      return { members, exams, logs, hasGrades, hasAttempts, studying, ...social, ...study }
    },
    async addMember(m) {
      const res = await client.from('members').insert(m).select('id,name,emoji,color').single()
      // 23505 = violazione di unicità in Postgres: qui l'unico campo unico è il nome
      if (res.error?.code === '23505') throw new Error('Esiste già qualcuno con questo nome')
      return check(res) as Member
    },
    async hasPin(memberId) {
      const res = await client.rpc('has_pin', { p_member: memberId })
      // PGRST202 = la funzione non esiste ancora sul database
      if (res.error?.code === 'PGRST202') return null
      return check(res) as boolean
    },
    async enterPin(memberId, pin) {
      return check(await client.rpc('enter_with_pin', { p_member: memberId, p_pin: pin })) as PinResult
    },
    async addExam({ cfu, grade, ...e }) {
      const row: Record<string, unknown> = hasGrades ? { ...e, cfu, grade } : e
      check(await client.from('exams').insert(row))
    },
    async updateExam(id, { cfu, grade, ...patch }) {
      const row: Record<string, unknown> = hasGrades ? { ...patch, cfu, grade } : patch
      check(await client.from('exams').update(row).eq('id', id))
    },
    async deleteExam(id) {
      check(await client.from('exams').delete().eq('id', id))
    },
    async placeBet(bet) {
      check(await client.from('bets').upsert(bet, { onConflict: 'exam_id,member_id,attempt' }))
    },
    async logStudy(member_id, day, minutes) {
      check(
        await client
          .from('study_logs')
          .upsert({ member_id, day, minutes }, { onConflict: 'member_id,day' }),
      )
    },
    async unlogStudy(member_id, day) {
      check(await client.from('study_logs').delete().eq('member_id', member_id).eq('day', day))
    },
    async setStudying(member_id, since) {
      const res =
        since === null
          ? await client.from('studying').delete().eq('member_id', member_id)
          : await client.from('studying').upsert({ member_id, started_at: new Date(since).toISOString() }, { onConflict: 'member_id' })
      if (!['PGRST205', '42P01'].includes(res.error?.code ?? '')) check(res)
    },
    async loadStudy(examIds, memberId) {
      const res = await client
        .from('study_sets')
        .select(SET_COLUMNS)
        .in('exam_id', examIds)
        .order('created_at', { ascending: false })
      const sets = readable(check(res) as StudySet[])
      if (sets.length === 0) return { sets, progress: [] }
      const progress = await client
        .from('study_progress')
        .select('set_id,member_id,best_score,flashcard_state')
        .eq('member_id', memberId)
        .in('set_id', sets.map((s) => s.id))
      return { sets, progress: check(progress) as StudyProgress[] }
    },
    async addStudySet(set) {
      return check(await client.from('study_sets').insert(set).select(SET_COLUMNS).single()) as StudySet
    },
    async deleteStudySet(id) {
      check(await client.from('study_sets').delete().eq('id', id))
    },
    async saveProgress(p) {
      check(await client.from('study_progress').upsert(p, { onConflict: 'set_id,member_id' }))
    },
    subscribe(cb) {
      const channel = client
        .channel('countdown-esami')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'exams' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'study_logs' }, cb)
        .subscribe()
      // Canale a parte: se la tabella non c'è ancora, gli altri aggiornamenti non ne risentono
      const betsChannel = client
        .channel('countdown-esami-bets')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bets' }, cb)
        .subscribe()
      const studyChannel = client
        .channel('countdown-esami-study')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'study_sets' }, cb)
        .subscribe()
      const nowChannel = client
        .channel('countdown-esami-now')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'studying' }, cb)
        .subscribe()
      // Rete di sicurezza se il realtime non è attivo
      const timer = setInterval(cb, 30_000)
      return () => {
        clearInterval(timer)
        client.removeChannel(channel)
        client.removeChannel(betsChannel)
        client.removeChannel(studyChannel)
        client.removeChannel(nowChannel)
      }
    },
  }
}

/* ---------------- Demo (solo questo browser) ---------------- */

const KEY = 'countdown-esami:demo'

function demoStore(): Store {
  const flags = { hasGrades: true, hasAttempts: true, hasBets: true, hasStudy: true }
  const STUDY = `${KEY}:study`
  const readStudy = (): { sets: StudySet[]; progress: StudyProgress[] } => {
    try {
      return { sets: [], progress: [], ...JSON.parse(localStorage.getItem(STUDY) ?? '{}') }
    } catch {
      return { sets: [], progress: [] }
    }
  }
  const read = (): Snapshot => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return { bets: [], ...(JSON.parse(raw) as Snapshot), ...flags }
    } catch {
      /* storage non disponibile */
    }
    return { members: [], exams: [], logs: [], bets: [], ...flags }
  }
  const listeners = new Set<() => void>()
  const write = (s: Snapshot) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      /* ignora */
    }
    listeners.forEach((l) => l())
  }
  const id = () => crypto.randomUUID()

  return {
    mode: 'demo',
    // le notifiche le spedisce il server: in demo non c'è
    async pushReady() {
      return false
    },
    async savePush() {},
    async deletePush() {},
    async testPush() {},
    async load() {
      const s = read()
      s.exams.sort((a, b) => a.date.localeCompare(b.date))
      return { ...s, studySets: readStudy().sets.map(({ id, exam_id }) => ({ id, exam_id })) }
    },
    async addMember(m) {
      const s = read()
      if (s.members.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) {
        throw new Error('Esiste già qualcuno con questo nome')
      }
      const member = { ...m, id: id() }
      s.members.push(member)
      write(s)
      return member
    },
    // In demo i dati sono solo su questo browser: il PIN è salvato così com'è
    async hasPin(memberId) {
      return localStorage.getItem(`${KEY}:pin:${memberId}`) !== null
    },
    async enterPin(memberId, pin) {
      const saved = localStorage.getItem(`${KEY}:pin:${memberId}`)
      if (saved === null) localStorage.setItem(`${KEY}:pin:${memberId}`, pin)
      return saved === null || saved === pin ? 'ok' : 'wrong'
    },
    async addExam(e) {
      const s = read()
      s.exams.push({ ...e, id: id() })
      write(s)
    },
    async updateExam(examId, patch) {
      const s = read()
      // come il database: si ricorda quando un esame viene segnato superato
      const stamp = (e: Exam) =>
        patch.done === undefined || patch.done === e.done ? {} : { passed_at: patch.done ? new Date().toISOString() : null }
      s.exams = s.exams.map((e) => (e.id === examId ? { ...e, ...patch, ...stamp(e) } : e))
      write(s)
    },
    async deleteExam(examId) {
      const s = read()
      s.exams = s.exams.filter((e) => e.id !== examId)
      // come sul database: i materiali legati all'esame se ne vanno con lui
      const study = readStudy()
      localStorage.setItem(STUDY, JSON.stringify({ ...study, sets: study.sets.filter((x) => x.exam_id !== examId) }))
      write(s)
    },
    async placeBet(bet) {
      const s = read()
      const same = (b: Bet) => b.exam_id === bet.exam_id && b.member_id === bet.member_id && b.attempt === bet.attempt
      s.bets = [...(s.bets ?? []).filter((b) => !same(b)), { ...bet, id: id() }]
      write(s)
    },
    async logStudy(member_id, day, minutes) {
      const s = read()
      const existing = s.logs.find((l) => l.member_id === member_id && l.day === day)
      if (existing) existing.minutes = minutes
      else s.logs.push({ id: id(), member_id, day, minutes })
      write(s)
    },
    async setStudying(member_id, since) {
      const s = read()
      const others = (s.studying ?? []).filter((x) => x.member_id !== member_id)
      s.studying = since === null ? others : [...others, { member_id, started_at: new Date(since).toISOString() }]
      write(s)
    },
    async unlogStudy(member_id, day) {
      const s = read()
      s.logs = s.logs.filter((l) => !(l.member_id === member_id && l.day === day))
      write(s)
    },
    async loadStudy(examIds, memberId) {
      const study = readStudy()
      return {
        sets: readable(study.sets.filter((s) => examIds.includes(s.exam_id))),
        progress: study.progress.filter((p) => p.member_id === memberId),
      }
    },
    async addStudySet(set) {
      const study = readStudy()
      const saved = { ...set, id: id(), created_at: new Date().toISOString() }
      study.sets.unshift(saved)
      // niente try: se lo spazio è finito chi crea deve saperlo
      localStorage.setItem(STUDY, JSON.stringify(study))
      return saved
    },
    async deleteStudySet(setId) {
      const study = readStudy()
      localStorage.setItem(
        STUDY,
        JSON.stringify({
          sets: study.sets.filter((s) => s.id !== setId),
          progress: study.progress.filter((p) => p.set_id !== setId),
        }),
      )
    },
    async saveProgress(p) {
      const study = readStudy()
      const same = (x: StudyProgress) => x.set_id === p.set_id && x.member_id === p.member_id
      const old = study.progress.find(same) ?? { best_score: null, flashcard_state: {} }
      study.progress = [...study.progress.filter((x) => !same(x)), { ...old, ...p }]
      localStorage.setItem(STUDY, JSON.stringify(study))
    },
    subscribe(cb) {
      listeners.add(cb)
      const onStorage = (e: StorageEvent) => e.key === KEY && cb()
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(cb)
        window.removeEventListener('storage', onStorage)
      }
    },
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const store: Store =
  url && anonKey ? supabaseStore(createClient(url, anonKey)) : demoStore()

/* ---------------- Chi sono io (per dispositivo) ---------------- */

const ME_KEY = 'countdown-esami:me'

export function getMe(): string | null {
  try {
    return localStorage.getItem(ME_KEY)
  } catch {
    return null
  }
}

export function setMe(id: string | null) {
  try {
    if (id) localStorage.setItem(ME_KEY, id)
    else localStorage.removeItem(ME_KEY)
  } catch {
    /* ignora */
  }
}
