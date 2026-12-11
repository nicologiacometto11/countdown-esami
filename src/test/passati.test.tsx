// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CfuProgress } from '../components/CfuProgress'
import { ExamForm } from '../components/ExamForm'
import { ExamList } from '../components/ExamList'
import { HowDidItGo } from '../components/HowDidItGo'
import { addDays, monthYear, toDay } from '../lib/dates'
import { academicYear, career } from '../lib/grades'
import { cleanTitle } from '../lib/title'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e1', member_id: 'm1', title: 'Analisi', date: '2024-11-14', notes: null, done: true, cfu: 9, grade: 28, ...over,
})
const members = new Map([['m1', { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }]])
const list = (exams: Exam[], showPast: boolean, extra = {}) =>
  render(
    <ExamList hasGrades exams={exams} members={members} meId="m1" showPast={showPast} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} {...extra} />,
  )
const box = () => document.querySelector('.countdown')!.textContent
const titles = () => [...document.querySelectorAll('.exam-title')].map((n) => n.textContent)
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('esami passati', () => {
  it('il voto è grande nel riquadro e la data è mese e anno', () => {
    list([exam()], true)
    expect(box()).toBe('28voto🦊')
    const meta = document.querySelector('.exam-meta')!.textContent!
    expect(meta).toContain('nov 2024')
    expect(meta).not.toContain('voto')
    expect(screen.queryByText(/giorni fa/)).toBeNull()
  })
  it('la lode si legge 30L', () => {
    list([exam({ grade: 31 })], true)
    expect(box()).toBe('30Lvoto🦊')
  })
  it('senza voto è un’idoneità', () => {
    list([exam({ grade: null })], true)
    expect(box()).toBe('✓idoneo🦊')
  })
  it('data passata ma non ancora segnato: in attesa', () => {
    list([exam({ done: false, grade: null, date: addDays(toDay(), -40) })], true)
    expect(box()).toBe('…in attesa🦊')
  })
  it('la vista Passati ha solo i passati, dal più recente', () => {
    const exams = [
      exam({ id: '1', title: 'Vecchio', date: '2023-02-01' }),
      exam({ id: '2', title: 'Recente', date: '2024-11-14' }),
      exam({ id: '3', title: 'Futuro', done: false, grade: null, date: addDays(toDay(), 20) }),
    ]
    list(exams, true)
    expect(titles()).toEqual(['Recente', 'Vecchio'])
    cleanup()
    list(exams, false)
    expect(titles()).toEqual(['Futuro'])
  })
  it('un esame superato oggi sta nei passati, non tra quelli in arrivo', () => {
    list([exam({ date: toDay() })], false)
    expect(titles()).toEqual([])
  })
  it('vista vuota con il suo messaggio', () => {
    list([], true)
    expect(screen.getByText(/Nessun esame passato/)).toBeTruthy()
  })
  it('mese e anno', () => {
    expect(monthYear('2024-11-14')).toBe('nov 2024')
  })
})

describe('idoneità', () => {
  it('si aggiunge come tipo, senza voto e al posto di scritto/orale', () => {
    const onAdd = vi.fn()
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Esame già dato')
    type('Materia', 'Lingua inglese')
    type('CFU', '6')
    type('Voto', '25')
    click('Orale')
    click('Idoneità ✓')
    expect(screen.queryByLabelText('Voto')).toBeNull()
    expect(screen.getByRole('button', { name: 'Orale' }).getAttribute('aria-pressed')).toBe('false')
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ notes: 'Idoneità', grade: null, cfu: 6, done: true }))
  })
  it('conta nei CFU ma non nella media', () => {
    expect(career([exam({ cfu: 9, grade: 24 }), exam({ cfu: 6, grade: 30, notes: 'Idoneità' })])).toEqual({ average: 24, cfu: 15 })
  })
  it('quando si segna superata chiede solo i CFU, e non ci si scommette', () => {
    const e = exam({ done: false, grade: null, notes: 'Idoneità', date: toDay() })
    list([e], false)
    click('Superato')
    expect(screen.getByLabelText('CFU')).toBeTruthy()
    expect(screen.queryByLabelText('Voto')).toBeNull()
    cleanup()
    list([{ ...e, member_id: 'altro', date: addDays(toDay(), 10) }], false, { onBet: () => {} })
    expect(screen.queryByRole('button', { name: /Scommetti/ })).toBeNull()
  })
  it('"Com’è andata?" dice Passato, non Ho il voto', () => {
    const e = exam({ done: false, grade: null, notes: 'Idoneità', date: addDays(toDay(), -1) })
    render(<HowDidItGo exams={[e]} hasGrades hasAttempts onUpdate={() => {}} onDelete={() => {}} />)
    expect(screen.getByRole('button', { name: 'Passato' })).toBeTruthy()
  })
})

describe('nomi degli esami', () => {
  it.each([
    ['VERIFICA CONOSCENZA LINGUA STRANIERA LIVELLO B1', 'Verifica conoscenza lingua straniera livello B1'],
    ['🖍️CORSO ZERO DI LINGUA ITALIANA 🖍️', 'Corso zero di lingua italiana'],
    ['latino 2', 'Latino 2'],
    ['ANALISI II', 'Analisi II'],
    ['BASI DI DATI', 'Basi di dati'],
    ['SQL', 'SQL'],
    ['Storia di Roma', 'Storia di Roma'],
    ['  diritto   privato 👨‍⚖️ ', 'Diritto privato'],
    ['iOS e Android', 'iOS e Android'],
  ])('%s → %s', (raw, clean) => {
    expect(cleanTitle(raw)).toBe(clean)
  })
  it('si pulisce al salvataggio', () => {
    const onAdd = vi.fn()
    render(<ExamForm hasGrades onAdd={onAdd} />)
    click('+ Aggiungi un esame')
    type('Materia', 'latino 2 📚')
    type('Data', addDays(toDay(), 9))
    click('Salva')
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ title: 'Latino 2' }))
  })
  it('un nome fatto solo di emoji non si può salvare', () => {
    render(<ExamForm hasGrades onAdd={vi.fn()} />)
    click('+ Aggiungi un esame')
    type('Materia', '📚')
    type('Data', addDays(toDay(), 9))
    expect((screen.getByRole('button', { name: 'Salva' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('libretto', () => {
  it('l’anno accademico va da ottobre a settembre', () => {
    expect(academicYear('2024-10-01')).toBe('2024/25')
    expect(academicYear('2025-09-30')).toBe('2024/25')
    expect(academicYear('2099-11-01')).toBe('2099/00')
  })
  it('si apre toccando la barra: CFU per anno e quanti mancano', () => {
    const exams = [
      exam({ id: '1', title: 'Latino', date: '2024-11-14', cfu: 12, grade: 28 }),
      exam({ id: '2', title: 'Inglese', date: '2025-02-01', cfu: 6, grade: null }),
      exam({ id: '3', title: 'Greco', date: '2026-01-10', cfu: 9, grade: 30 }),
      exam({ id: '4', title: 'Da fare', done: false, grade: null, date: addDays(toDay(), 5) }),
    ]
    render(<CfuProgress cfu={27} exams={exams} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    click(/27 \/ 180 CFU/)
    const text = screen.getByRole('dialog').textContent!
    expect(text).toContain('153') // mancanti
    expect(text).toContain('28,86') // media: (28×12 + 30×9) / 21
    expect(text).toContain('2025/26 · 9 CFU')
    expect(text).toContain('2024/25 · 18 CFU')
    expect(text).toContain('Inglese')
    expect(text).not.toContain('Da fare')
    click('Chiudi')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('niente zoom su iPhone', () => {
  it('aprendo il modulo non si apre da sola la tastiera', () => {
    render(<ExamForm hasGrades onAdd={vi.fn()} />)
    click('+ Aggiungi un esame')
    expect(document.activeElement).not.toBe(screen.getByLabelText('Materia'))
  })
  it('Safari non ingrandisce da solo quando si tocca un campo', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/name="viewport"[^>]*maximum-scale=1/)
  })
})
