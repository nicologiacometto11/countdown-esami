// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CfuProgress } from '../components/CfuProgress'
import { ExamForm } from '../components/ExamForm'
import { ExamList } from '../components/ExamList'
import { addDays, toDay } from '../lib/dates'
import { examType, isPartial } from '../lib/examType'
import { career } from '../lib/grades'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e1', member_id: 'm1', title: 'Basi di dati', date: '2025-02-10', notes: null, done: true, cfu: 9, grade: 28, ...over,
})
// un parziale salvato con dei CFU (messi prima, o a mano) non li deve contare
const partial = exam({ id: 'p', title: 'Esonero', notes: 'Parziale', cfu: 6, grade: 20 })
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const list = (e: Exam, showPast: boolean, onResult = vi.fn()) =>
  render(<ExamList hasGrades exams={[e]} members={new Map()} meId="m1" showPast={showPast} onResult={onResult} onEdit={() => {}} onDelete={() => {}} />)

describe('parziali ed esoneri', () => {
  it('si combinano con scritto e orale', () => {
    expect(examType(false, false, true)).toBe('Parziale')
    expect(examType(true, false, true)).toBe('Scritto · parziale')
    expect(isPartial('Scritto + orale · parziale')).toBe(true)
    expect(isPartial('Scritto')).toBe(false)
    expect(isPartial('ripassare il parziale')).toBe(false) // vecchia nota a mano
  })
  it('non contano né nei CFU né nella media', () => {
    expect(career([exam(), partial])).toEqual({ average: 28, cfu: 9 })
  })
  it('si aggiungono senza CFU, anche già dati e con un voto', () => {
    const onAdd = vi.fn()
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Esame già dato')
    type('Materia', 'Esonero informatica')
    type('CFU', '6')
    click('Scritto')
    click('Parziale / esonero')
    expect(screen.queryByLabelText('CFU')).toBeNull()
    type('Voto', '27')
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ notes: 'Scritto · parziale', cfu: null, grade: 27, done: true }))
  })
  it('idoneità e parziale si escludono', () => {
    render(<ExamForm hasGrades onAdd={vi.fn()} />)
    click('+ Aggiungi un esame')
    const on = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')
    click('Parziale / esonero')
    click('Idoneità ✓')
    expect(on('Parziale / esonero')).toBe('false')
    click('Parziale / esonero')
    expect(on('Idoneità ✓')).toBe('false')
  })
  it('"Superato" chiede solo il voto, facoltativo', () => {
    const onResult = vi.fn()
    list({ ...partial, done: false, grade: null, date: toDay() }, false, onResult)
    click('Superato')
    expect(screen.queryByLabelText('CFU')).toBeNull()
    type('Voto', '25')
    click('Salva')
    expect(onResult).toHaveBeenCalledWith(expect.anything(), { done: true, cfu: null, grade: 25 })
  })
  it('tra i passati senza voto dice "superato", non "idoneo", e non mostra CFU', () => {
    list({ ...partial, grade: null }, true)
    expect(document.querySelector('.countdown')!.textContent).toBe('✓superato')
    expect(document.querySelector('.exam-meta')!.textContent).toContain('Parziale')
    expect(document.querySelector('.exam-meta')!.textContent).not.toContain('CFU')
  })
  it('in programma ha il countdown ma non mostra CFU', () => {
    list({ ...partial, done: false, grade: null, date: addDays(toDay(), 12) }, false)
    expect(document.querySelector('.countdown')!.textContent).toBe('12giorni')
    expect(document.querySelector('.exam-meta')!.textContent).not.toContain('CFU')
  })
  it('non stanno nel libretto', () => {
    render(<CfuProgress cfu={9} exams={[exam(), partial]} />)
    click(/CFU/)
    const text = screen.getByRole('dialog').textContent!
    expect(text).toContain('2024/25 · 9 CFU')
    expect(text).not.toContain('Esonero')
  })
})
