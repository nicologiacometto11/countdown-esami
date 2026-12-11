// @vitest-environment jsdom
import { createClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamList } from '../components/ExamList'
import { Flashcards } from '../components/Flashcards'
import { MindMap } from '../components/MindMap'
import { QuizPlayer } from '../components/QuizPlayer'
import { StudyPanel } from '../components/StudyPanel'
import { dueCards, grade } from '../lib/leitner'
import { store, supabaseStore } from '../lib/store'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

const questions = [1, 2, 3].map((n) => ({ domanda: `Domanda ${n}?`, opzioni: ['uno', 'due', 'tre', 'quattro'], giusta: 0, spiegazione: `Perché ${n}.` }))

describe('quiz', () => {
  it('una domanda alla volta, subito giusto o sbagliato, punteggio e solo gli sbagliati', () => {
    const onScore = vi.fn()
    render(<QuizPlayer questions={questions} onScore={onScore} />)
    expect(screen.queryByText('Domanda 2?')).toBeNull()
    click('uno')
    expect(screen.getByText(/Giusto/)).toBeTruthy()
    expect(screen.getByText('Perché 1.')).toBeTruthy()
    click('Avanti')
    click('due')
    expect(screen.getByText(/Sbagliato/)).toBeTruthy()
    click('Avanti')
    click('uno')
    click('Vedi il risultato')
    expect(screen.getByText('2 / 3')).toBeTruthy()
    expect(onScore).toHaveBeenCalledWith(2)

    click('Rifai solo gli sbagliati')
    expect(screen.getByText('Domanda 2?')).toBeTruthy()
    click('uno')
    click('Vedi il risultato')
    expect(screen.getByText('1 / 1')).toBeTruthy()
    expect(onScore).toHaveBeenCalledTimes(1) // il ripasso degli sbagliati non fa record
  })
})

describe('Leitner', () => {
  const today = '2026-12-11'
  it('chi la sa sale di scatola e torna più tardi; chi non la sa torna alla prima, oggi', () => {
    let state = grade({}, 0, true, today)
    expect(state[0]).toEqual({ box: 2, due: '2026-12-12' })
    state = grade(state, 0, true, today)
    expect(state[0]).toEqual({ box: 3, due: '2026-12-14' })
    for (let i = 0; i < 9; i++) state = grade(state, 0, true, today)
    expect(state[0].box).toBe(5)
    expect(grade(state, 0, false, today)[0]).toEqual({ box: 1, due: today })
  })
  it('da ripassare oggi: prima le sbagliate, poi le nuove, poi le altre scadute', () => {
    const state = { 0: { box: 3, due: today }, 1: { box: 4, due: '2027-01-01' }, 3: { box: 1, due: today } }
    expect(dueCards(state, 4, today)).toEqual([3, 2, 0])
  })
  it('la carta si gira, la sbagliata ricompare e il contatore scende', () => {
    const onState = vi.fn()
    render(<Flashcards cards={[{ fronte: 'F1', retro: 'R1' }, { fronte: 'F2', retro: 'R2' }]} initial={{}} onState={onState} />)
    expect(screen.getByText('Da ripassare oggi: 2')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'La sapevo' })).toBeNull()
    click(/F1/)
    expect(screen.getByText('R1')).toBeTruthy()
    click('Non la sapevo')
    click(/F2/)
    click('La sapevo')
    expect(screen.getByText('Da ripassare oggi: 1')).toBeTruthy()
    click(/F1/)
    click('La sapevo')
    expect(screen.getByText(/Per oggi hai finito/)).toBeTruthy()
    expect(onState).toHaveBeenCalledTimes(3)
  })
})

describe('mappa', () => {
  it('i rami si aprono e si chiudono toccandoli', () => {
    render(<MindMap map={{ titolo: 'Tema', nodi: [{ testo: 'Ramo', figli: [{ testo: 'Foglia', figli: [] }] }] }} />)
    expect(screen.queryByText('Foglia')).toBeNull()
    click(/Ramo/)
    expect(screen.getByText('Foglia')).toBeTruthy()
    click(/Ramo/)
    expect(screen.queryByText('Foglia')).toBeNull()
  })
})

describe('pannello Studia con l’AI', () => {
  const exam = (over: Partial<Exam> = {}): Exam => ({
    id: 'e1', member_id: 'me', title: 'Basi di dati', date: '2027-01-10', notes: null, done: false, cfu: 9, grade: null, ...over,
  })
  const members = new Map([
    ['me', { id: 'me', name: 'Anna', emoji: '🦊', color: '#f00' }],
    ['bea', { id: 'bea', name: 'Bea', emoji: '🐼', color: '#00f' }],
  ])
  const panel = (props: Partial<React.ComponentProps<typeof StudyPanel>> = {}) =>
    render(<StudyPanel exam={exam()} exams={[exam()]} members={members} meId="me" hidden={[]} onDelete={() => {}} onClose={() => {}} {...props} />)

  it('prompt → incolla → crea → il quiz si apre e resta salvato', async () => {
    panel()
    type('Argomento o capitolo (facoltativo)', 'indici')
    const prompt = screen.getByLabelText('Prompt da copiare') as HTMLTextAreaElement
    expect(prompt.value).toContain('indici')
    expect(screen.getByText(/allega il PDF dei tuoi appunti/)).toBeTruthy()
    type('Incolla qui la risposta', 'Ecco!\n```json\n' + JSON.stringify([...questions, { domanda: 'rotta' }]) + '\n```')
    click('Crea')
    expect(await screen.findByText('Domanda 1?')).toBeTruthy()
    expect(screen.getByText('1 domanda scartata perché incompleta')).toBeTruthy()

    click('uno')
    click('Avanti')
    click('uno')
    click('Avanti')
    click('uno')
    click('Vedi il risultato')
    click('← Torna ai materiali')
    expect(await screen.findByText(/miglior punteggio 3\/3/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /indici.*Anna/ }).textContent).toContain('Anna')
  })
  it('se non si legge, errore chiaro e si può ricopiare il prompt', () => {
    panel()
    type('Incolla qui la risposta', 'boh')
    click('Crea')
    expect(screen.getByRole('alert').textContent).toContain('assicurati di aver copiato tutto il blocco JSON')
    expect(screen.getByRole('button', { name: 'Copia di nuovo il prompt' })).toBeTruthy()
  })
  it('vede i materiali di chi ha lo stesso esame, ma può eliminare solo i suoi', async () => {
    const card = [{ fronte: 'a', retro: 'b' }]
    await store.addStudySet({ exam_id: 'e2', member_id: 'bea', kind: 'flashcards', title: 'Di Bea', topic: null, content: card })
    await store.addStudySet({ exam_id: 'e1', member_id: 'me', kind: 'flashcards', title: 'Mio', topic: null, content: card })
    await store.addStudySet({ exam_id: 'e9', member_id: 'bea', kind: 'flashcards', title: 'Altro esame', topic: null, content: card })
    const onDelete = vi.fn()
    panel({ exams: [exam(), exam({ id: 'e2', member_id: 'bea', title: 'BASI DI DATI' }), exam({ id: 'e9', title: 'Latino' })], onDelete })
    expect(await screen.findByText('Di Bea')).toBeTruthy()
    expect(screen.queryByText('Altro esame')).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Elimina/ })).toHaveLength(1)
    click('Elimina Mio')
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mio' }))
  })
  const list = (extra: object) =>
    render(<ExamList hasGrades exams={[exam(), exam({ id: 'e2', member_id: 'bea' })]} members={members} meId="me" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} {...extra} />)
  const buttons = () => screen.queryAllByRole('button', { name: /Studia con l’AI/ }).map((b) => b.textContent)

  it('sul mio esame il pulsante c’è sempre; su quelli degli altri solo se c’è già qualcosa', () => {
    list({ onStudy: () => {}, materials: () => 0 })
    expect(buttons()).toEqual(['🧠 Studia con l’AI'])
    cleanup()
    list({ onStudy: () => {}, materials: () => 2 })
    expect(buttons()).toEqual(['🧠 Studia con l’AI · 2 materiali', '🧠 Studia con l’AI · 2 materiali'])
    cleanup()
    list({ onStudy: () => {}, materials: (e: Exam) => (e.id === 'e2' ? 1 : 0) })
    expect(buttons()).toEqual(['🧠 Studia con l’AI', '🧠 Studia con l’AI · 1 materiale'])
  })
  it('senza tabella non c’è', () => {
    list({})
    expect(buttons()).toEqual([])
  })
  it('sull’esame di un altro si usa quello che c’è, ma non si crea', async () => {
    await store.addStudySet({ exam_id: 'e2', member_id: 'bea', kind: 'flashcards', title: 'Di Bea', topic: null, content: [{ fronte: 'a', retro: 'b' }] })
    const hers = exam({ id: 'e2', member_id: 'bea' })
    panel({ exam: hers, exams: [hers] })
    expect(await screen.findByText('Di Bea')).toBeTruthy()
    expect(screen.queryByLabelText('Prompt da copiare')).toBeNull()
    expect(screen.queryByLabelText('Incolla qui la risposta')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Crea' })).toBeNull()
    expect(screen.getByText(/Li crea Bea/)).toBeTruthy()
  })
  it('l’elenco dei materiali esistenti arriva con i dati dell’app', async () => {
    const saved = await store.addStudySet({ exam_id: 'e1', member_id: 'me', kind: 'flashcards', title: 't', topic: null, content: [{ fronte: 'a', retro: 'b' }] })
    expect((await store.load()).studySets).toEqual([{ id: saved.id, exam_id: 'e1' }])
  })
})

describe('database senza studio-ai.sql', () => {
  it('l’app carica lo stesso e la funzione risulta non disponibile', async () => {
    const fetch = async (input: RequestInfo | URL) =>
      String(input).includes('/study_sets')
        ? Response.json({ code: 'PGRST205', message: 'not found' }, { status: 404 })
        : Response.json([], { headers: { 'content-range': '*/0' } })
    const data = await supabaseStore(createClient('http://fake.local', 'key', { global: { fetch } })).load()
    expect(data.hasStudy).toBe(false)
  })
})
