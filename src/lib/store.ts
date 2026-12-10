import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Exam, Member, Snapshot, StudyLog } from './types'

export type PinResult = 'ok' | 'wrong' | 'locked'

export interface Store {
  mode: 'supabase' | 'demo'
  load(): Promise<Snapshot>
  addMember(m: Omit<Member, 'id'>): Promise<Member>
  /** null = PIN non disponibile (supabase/pin.sql non ancora eseguito) */
  hasPin(memberId: string): Promise<boolean | null>
  /** Controlla il PIN; se il profilo non ne ha ancora uno, salva questo */
  enterPin(memberId: string, pin: string): Promise<PinResult>
  addExam(e: Omit<Exam, 'id' | 'done'>): Promise<void>
  setExamDone(id: string, done: boolean): Promise<void>
  deleteExam(id: string): Promise<void>
  logStudy(memberId: string, day: string, minutes: number): Promise<void>
  unlogStudy(memberId: string, day: string): Promise<void>
  /** Chiama cb quando i dati cambiano (anche da altri dispositivi). Ritorna l'unsubscribe. */
  subscribe(cb: () => void): () => void
}

/* ---------------- Supabase (dati condivisi tra tutti) ---------------- */

export function supabaseStore(client: SupabaseClient): Store {
  const check = <T>(res: { data: T; error: { message: string } | null }): T => {
    if (res.error) throw new Error(res.error.message)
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

  return {
    mode: 'supabase',
    async load() {
      const [members, exams, logs] = await Promise.all([
        loadAll<Member>('members', 'id,name,emoji,color'),
        loadAll<Exam>('exams', 'id,member_id,title,date,notes,done'),
        loadAll<StudyLog>('study_logs', 'id,member_id,day,minutes'),
      ])
      exams.sort((a, b) => a.date.localeCompare(b.date))
      return { members, exams, logs }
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
    async addExam(e) {
      check(await client.from('exams').insert(e))
    },
    async setExamDone(id, done) {
      check(await client.from('exams').update({ done }).eq('id', id))
    },
    async deleteExam(id) {
      check(await client.from('exams').delete().eq('id', id))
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
    subscribe(cb) {
      const channel = client
        .channel('countdown-esami')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'exams' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'study_logs' }, cb)
        .subscribe()
      // Rete di sicurezza se il realtime non è attivo
      const timer = setInterval(cb, 30_000)
      return () => {
        clearInterval(timer)
        client.removeChannel(channel)
      }
    },
  }
}

/* ---------------- Demo (solo questo browser) ---------------- */

const KEY = 'countdown-esami:demo'

function demoStore(): Store {
  const read = (): Snapshot => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return JSON.parse(raw) as Snapshot
    } catch {
      /* storage non disponibile */
    }
    return { members: [], exams: [], logs: [] }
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
    async load() {
      const s = read()
      s.exams.sort((a, b) => a.date.localeCompare(b.date))
      return s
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
      s.exams.push({ ...e, id: id(), done: false })
      write(s)
    },
    async setExamDone(examId, done) {
      const s = read()
      s.exams = s.exams.map((e) => (e.id === examId ? { ...e, done } : e))
      write(s)
    },
    async deleteExam(examId) {
      const s = read()
      s.exams = s.exams.filter((e) => e.id !== examId)
      write(s)
    },
    async logStudy(member_id, day, minutes) {
      const s = read()
      const existing = s.logs.find((l) => l.member_id === member_id && l.day === day)
      if (existing) existing.minutes = minutes
      else s.logs.push({ id: id(), member_id, day, minutes })
      write(s)
    },
    async unlogStudy(member_id, day) {
      const s = read()
      s.logs = s.logs.filter((l) => !(l.member_id === member_id && l.day === day))
      write(s)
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
