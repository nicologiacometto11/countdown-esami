import type { Card, MapData, MapNode, QuizItem, StudyContent, StudyKind } from './types'

/**
 * Trasforma quello che si incolla da Claude o ChatGPT in un quiz, delle flashcard o una mappa.
 * La risposta può avere ```json, frasi prima e dopo, piccoli errori: si cerca il primo JSON buono.
 */

export type Parsed = { ok: true; content: StudyContent; notice: string | null } | { ok: false; error: string }

const UNREADABLE = 'Non riesco a leggere la risposta: assicurati di aver copiato tutto il blocco JSON'
const MAX_ITEMS = 50
const MAX_DEPTH = 6
const MAX_TEXT = 600_000

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Testo non vuoto, accorciato se è esagerato. */
function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null
  const s = String(v).trim()
  if (!s) return null
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

function quizItem(v: unknown): QuizItem | null {
  if (!isObj(v) || !Array.isArray(v.opzioni) || v.opzioni.length !== 4) return null
  const domanda = text(v.domanda, 400)
  const spiegazione = text(v.spiegazione, 700)
  const opzioni = v.opzioni.map((o) => text(o, 250))
  const giusta = typeof v.giusta === 'string' && /^\s*[0-3]\s*$/.test(v.giusta) ? Number(v.giusta) : v.giusta
  if (!domanda || !spiegazione || opzioni.includes(null)) return null
  if (typeof giusta !== 'number' || !Number.isInteger(giusta) || giusta < 0 || giusta > 3) return null
  return { domanda, opzioni: opzioni as string[], giusta, spiegazione }
}

function card(v: unknown): Card | null {
  if (!isObj(v)) return null
  const fronte = text(v.fronte, 300)
  const retro = text(v.retro, 800)
  return fronte && retro ? { fronte, retro } : null
}

interface Found {
  content: StudyContent | null
  discarded: number
  cut: boolean
}

function list(v: unknown, keys: string[], item: (x: unknown) => QuizItem | Card | null): Found | null {
  // a volte l'elenco arriva dentro un oggetto: {"domande": [...]}
  const entries = Array.isArray(v) ? v : isObj(v) ? Object.values(v).find(Array.isArray) : null
  // un elenco di tutt'altro (numeri, o carte quando si aspetta un quiz) non è la risposta
  if (!entries?.some((x) => isObj(x) && keys.some((k) => k in x))) return null
  const good = entries.map(item).filter((x) => x !== null)
  return {
    content: good.length ? (good.slice(0, MAX_ITEMS) as QuizItem[] | Card[]) : null,
    discarded: entries.length - good.length,
    cut: good.length > MAX_ITEMS,
  }
}

function map(v: unknown): Found | null {
  if (!isObj(v) || !Array.isArray(v.nodi)) return null
  const titolo = text(v.titolo, 100)
  if (!titolo) return null
  let kept = 0
  let discarded = 0
  let cut = false
  // livello per livello: se si taglia, si perdono i dettagli e non gli argomenti principali
  const roots: MapNode[] = []
  const queue = [{ from: v.nodi as unknown[], into: roots, depth: 1 }]
  for (const { from, into, depth } of queue) {
    for (const raw of from) {
      const testo = isObj(raw) ? text(raw.testo, 200) : text(raw, 200)
      if (!testo) {
        discarded++
        continue
      }
      if (kept >= MAX_ITEMS || depth > MAX_DEPTH) {
        cut = true
        continue
      }
      kept++
      const node: MapNode = { testo, figli: [] }
      into.push(node)
      if (isObj(raw) && Array.isArray(raw.figli)) queue.push({ from: raw.figli, into: node.figli, depth: depth + 1 })
    }
  }
  return { content: kept ? ({ titolo, nodi: roots } as MapData) : null, discarded, cut }
}

const read = (kind: StudyKind, value: unknown): Found | null =>
  kind === 'map'
    ? map(value)
    : kind === 'quiz'
      ? list(value, ['domanda', 'opzioni'], quizItem)
      : list(value, ['fronte', 'retro'], card)

/** Controlla un contenuto già salvato; null se non è utilizzabile. */
export const cleanContent = (kind: StudyKind, value: unknown): StudyContent | null => read(kind, value)?.content ?? null

/** Posizione della parentesi che chiude quella in `start`, saltando quelle dentro le stringhe. */
function closing(s: string, start: number): number {
  let depth = 0
  let inString = false
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '[' || c === '{') depth++
    else if ((c === ']' || c === '}') && --depth === 0) return i
  }
  return -1
}

/** Ripara gli errori più comuni: virgole in più, a capo dentro le frasi, barre rovesciate. */
function repair(s: string): string {
  let out = ''
  let inString = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inString) {
      if (c === '\\') {
        const next = s[i + 1] ?? ''
        if ('"\\/bfnrtu'.includes(next)) {
          out += c + next
          i++
        } else out += '\\\\'
        continue
      }
      if (c === '"') inString = false
      out += c === '\n' ? '\\n' : c === '\r' ? '' : c === '\t' ? '\\t' : c
      continue
    }
    if (c === '"') inString = true
    if (c === ',' && /^\s*[\]}]/.test(s.slice(i + 1, i + 200))) continue
    out += c
  }
  return out
}

function parseJson(s: string): unknown {
  for (const attempt of [s, repair(s)]) {
    try {
      return JSON.parse(attempt)
    } catch {
      /* si prova riparato */
    }
  }
  return undefined
}

function search(kind: StudyKind, source: string): Found | null {
  let rejected: Found | null = null
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== '[' && source[i] !== '{') continue
    const end = closing(source, i)
    if (end < 0) continue
    const found = read(kind, parseJson(source.slice(i, end + 1)))
    if (found?.content) return found
    rejected ??= found
  }
  return rejected
}

const NOUNS: Record<StudyKind, [one: string, many: string, ending: [string, string]]> = {
  quiz: ['domanda', 'domande', ['scartata perché incompleta', 'scartate perché incomplete']],
  flashcards: ['carta', 'carte', ['scartata perché incompleta', 'scartate perché incomplete']],
  map: ['voce', 'voci', ['scartata perché incompleta', 'scartate perché incomplete']],
}

export function parseAnswer(kind: StudyKind, answer: string): Parsed {
  const source = answer.slice(0, MAX_TEXT)
  // ultima spiaggia: virgolette curve al posto di quelle dritte
  const found = search(kind, source) ?? search(kind, source.replace(/[“”]/g, '"'))
  if (!found) return { ok: false, error: UNREADABLE }

  const [one, many, [endingOne, endingMany]] = NOUNS[kind]
  const skipped =
    found.discarded === 0 ? null : found.discarded === 1 ? `1 ${one} ${endingOne}` : `${found.discarded} ${many} ${endingMany}`
  if (!found.content) return { ok: false, error: `${UNREADABLE} (${skipped ?? 'non c’è niente di completo'})` }

  const notice = [skipped, found.cut ? `Tenute solo le prime ${MAX_ITEMS}` : null].filter(Boolean).join('. ')
  return { ok: true, content: found.content, notice: notice || null }
}
