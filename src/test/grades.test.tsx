// @vitest-environment jsdom
import { createClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamForm } from '../components/ExamForm'
import { ExamList } from '../components/ExamList'
import { addDays, toDay } from '../lib/dates'
import { career, formatAverage } from '../lib/grades'
import { supabaseStore } from '../lib/store'
import type { Exam } from '../lib/types'

afterEach(cleanup)

const exam = (over: Partial<Exam>): Exam => ({
  id: 'e', member_id: 'm1', title: 'Analisi', date: addDays(toDay(), 5), notes: null, done: true, cfu: 6, grade: null, ...over,
})
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('media pesata', () => {
  it('pesa i voti con i CFU', () => {
    const r = career([exam({ cfu: 12, grade: 30 }), exam({ cfu: 6, grade: 18 })])
    expect(r).toEqual({ average: 26, cfu: 18 })
  })
  it('la lode vale 30, le idoneità contano solo nei CFU', () => {
    expect(career([exam({ cfu: 6, grade: 31 }), exam({ cfu: 3, grade: null })])).toEqual({ average: 30, cfu: 9 })
  })
  it('ignora gli esami non ancora passati', () => {
    expect(career([exam({ done: false, grade: 30 })])).toEqual({ average: null, cfu: 0 })
  })
  it('si scrive con la virgola', () => {
    expect(formatAverage(27.456)).toBe('27,46')
  })
})

describe('ExamForm', () => {
  it('salva un esame futuro con i CFU', () => {
    const onAdd = vi.fn(async () => {})
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Aggiungi un esame')
    type('Materia', 'Fisica')
    type('Data', addDays(toDay(), 10))
    type('CFU', '9')
    expect(screen.queryByLabelText('Voto')).toBeNull()
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ cfu: 9, grade: null, done: false }))
  })
  it('ha un pulsante per gli esami già dati: voto subito, CFU obbligatori', () => {
    const onAdd = vi.fn(async () => {})
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Esame già dato')
    type('Materia', 'Fisica')
    type('Voto', '28')
    expect((screen.getByRole('button', { name: 'Salva' }) as HTMLButtonElement).disabled).toBe(true)
    type('CFU', '9')
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ date: toDay(), cfu: 9, grade: 28, done: true }))
  })
  it('un’idoneità già data risulta passata anche senza voto', () => {
    const onAdd = vi.fn(async () => {})
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Esame già dato')
    type('Materia', 'Inglese')
    type('Data', '2026-02-10')
    type('CFU', '3')
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ grade: null, done: true }))
  })
})

describe('ExamList', () => {
  it('quando segni un esame come passato chiede CFU e voto', () => {
    const onResult = vi.fn()
    const e = exam({ done: false, cfu: null, date: toDay() })
    render(<ExamList hasGrades exams={[e]} members={new Map()} meId="m1" showPast={false} onResult={onResult} onEdit={() => {}} onDelete={() => {}} />)
    fireEvent.click(screen.getByTitle('Passato! 🎉'))
    type('CFU', '12')
    type('Voto', '31')
    click('Salva')
    expect(onResult).toHaveBeenCalledWith(e, { done: true, cfu: 12, grade: 31 })
  })
})

describe('database non ancora aggiornato con voti.sql', () => {
  it('carica comunque gli esami e segnala che i voti non ci sono', async () => {
    const fetch = async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.searchParams.get('select')?.includes('cfu')) {
        return Response.json({ code: '42703', message: 'column exams.cfu does not exist' }, { status: 400 })
      }
      const rows = url.pathname.endsWith('exams') ? [{ id: '1', date: '2027-01-01' }] : []
      return Response.json(rows, { headers: { 'content-range': `0-0/${rows.length}` } })
    }
    const data = await supabaseStore(createClient('http://fake.local', 'key', { global: { fetch } })).load()
    expect(data.hasGrades).toBe(false)
    expect(data.exams).toHaveLength(1)
  })
})
