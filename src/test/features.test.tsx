// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CfuProgress } from '../components/CfuProgress'
import { ExamList } from '../components/ExamList'
import { HowDidItGo } from '../components/HowDidItGo'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

const isPast = (x: Exam) => x.done || x.date < toDay()
const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e1', member_id: 'm1', title: 'Analisi', date: addDays(toDay(), -2), notes: null, done: false, cfu: 9, grade: null, ...over,
})
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe("Com'è andata?", () => {
  const setup = (exams = [exam()]) => {
    const onUpdate = vi.fn()
    const onDelete = vi.fn()
    render(<HowDidItGo exams={exams} hasGrades onUpdate={onUpdate} onDelete={onDelete} />)
    return { onUpdate, onDelete }
  }

  it('chiede solo degli esami con data passata e non ancora segnati', () => {
    setup([exam(), exam({ id: '2', title: 'Futuro', date: addDays(toDay(), 3) }), exam({ id: '3', title: 'Fatto', done: true }), exam({ id: '4', title: 'Oggi', date: toDay() })])
    expect(screen.getByText('Analisi')).toBeTruthy()
    for (const t of ['Futuro', 'Fatto', 'Oggi']) expect(screen.queryByText(t)).toBeNull()
  })
  it('passato → salva CFU e voto', () => {
    const { onUpdate } = setup()
    click('Passato')
    type('Voto', '27')
    click('Salva')
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }), { done: true, cfu: 9, grade: 27 })
  })
  it('spostato → salva la nuova data', () => {
    const { onUpdate } = setup()
    click('Spostato')
    type('Nuova data', addDays(toDay(), 20))
    click('Salva')
    expect(onUpdate).toHaveBeenCalledWith(expect.anything(), { date: addDays(toDay(), 20) })
  })
  it('non passato, senza database aggiornato → toglie l’esame (si può annullare dalla barra)', () => {
    const { onDelete } = setup()
    click('Non passato')
    expect(onDelete).toHaveBeenCalledTimes(1)
  })
})

describe('modifica esame', () => {
  const edit = (e: Exam) => {
    const onEdit = vi.fn()
    render(<ExamList hasGrades exams={[e]} members={new Map()} meId="m1" showPast={isPast(e)} onResult={() => {}} onEdit={onEdit} onDelete={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    fireEvent.click(screen.getByTitle('Modifica'))
    return onEdit
  }

  it('cambia data, tipo e CFU partendo dai valori attuali', () => {
    const e = exam({ date: addDays(toDay(), 5) })
    const onEdit = edit(e)
    expect((screen.getByLabelText('Materia') as HTMLInputElement).value).toBe('Analisi')
    type('Data', addDays(toDay(), 12))
    click('Orale')
    type('CFU', '6')
    click('Salva')
    expect(onEdit).toHaveBeenCalledWith(e, { title: 'Analisi', date: addDays(toDay(), 12), notes: 'Orale', cfu: 6, grade: null, done: false })
  })
  it('permette di correggere il voto di un esame passato', () => {
    const onEdit = edit(exam({ done: true, grade: 24 }))
    type('Voto', '25')
    click('Salva')
    expect(onEdit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ grade: 25, done: true }))
  })
  it('non cancella le vecchie note scritte a mano', () => {
    const onEdit = edit(exam({ notes: 'aula 3' }))
    click('Salva')
    expect(onEdit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ notes: 'aula 3' }))
  })
})

describe('barra dei CFU', () => {
  it('parte da 180 e ricorda il totale scelto', () => {
    const { unmount } = render(<CfuProgress cfu={96} exams={[]} />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuemax')).toBe('180')
    expect(screen.queryByLabelText('CFU totali del corso')).toBeNull() // solo una linea, senza campi
    fireEvent.click(screen.getByRole('button', { name: /96 \/ 180 CFU/ }))
    type('CFU totali del corso', '120')
    unmount()
    render(<CfuProgress cfu={96} exams={[]} />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuemax')).toBe('120')
    expect(screen.getByRole('button', { name: /96 \/ 120 CFU · 80%/ })).toBeTruthy()
  })
})

describe('icona sul telefono', () => {
  it('il manifest è collegato e tutte le icone esistono', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain('rel="manifest"')
    expect(html).toContain('rel="apple-touch-icon"')
    const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
    expect(manifest.display).toBe('standalone')
    for (const icon of manifest.icons) expect(existsSync(`public/${icon.src}`)).toBe(true)
    expect(existsSync('public/apple-touch-icon.png')).toBe(true)
  })
})

describe('pulsanti degli esami', () => {
  it.each([
    [false, ['⋯', 'Superato', 'Modifica', 'Elimina']],
    [true, ['⋯', 'Ripristina', 'Modifica', 'Elimina']],
  ])('hanno il nome scritto (esame superato: %s)', (done, names) => {
    render(<ExamList hasGrades exams={[exam({ done })]} members={new Map()} meId="m1" showPast={isPast(exam({ done }))} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(names)
  })
})

describe('"Superato" solo dal giorno dell’esame', () => {
  const list = (e: Exam) =>
    render(<ExamList hasGrades exams={[e]} members={new Map()} meId="m1" showPast={isPast(e)} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />)
  const superato = () => screen.queryByRole('button', { name: 'Superato' })

  it('non c’è su un esame futuro', () => {
    list(exam({ date: addDays(toDay(), 34) }))
    expect(superato()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    expect(screen.getByRole('button', { name: 'Modifica' })).toBeTruthy()
  })
  it('c’è il giorno dell’esame e dopo', () => {
    list(exam({ date: toDay() }))
    expect(superato()).toBeTruthy()
  })
})
