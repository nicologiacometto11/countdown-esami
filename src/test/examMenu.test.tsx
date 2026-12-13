// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamList } from '../components/ExamList'
import { Leaderboard } from '../components/Leaderboard'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(cleanup)

const exam = (o: Partial<Exam> = {}): Exam => ({
  id: 'e1', member_id: 'm1', title: 'Fisica', date: addDays(toDay(), 5), notes: null, done: false, cfu: 9, grade: null, attempts: [], ...o,
})
const names = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)

describe('Modifica ed Elimina stanno dietro “⋯”', () => {
  it('di partenza non si vedono', () => {
    render(<ExamList hasGrades exams={[exam()]} members={new Map()} meId="m1" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />)
    expect(names()).toEqual(['Altre azioni'])
  })
  it('“⋯” li apre e li richiude', () => {
    const onDelete = vi.fn()
    render(<ExamList hasGrades exams={[exam()]} members={new Map()} meId="m1" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={onDelete} />)
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    expect(names()).toEqual(['Altre azioni', 'Modifica', 'Elimina'])
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    expect(names()).toEqual(['Altre azioni'])
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
    fireEvent.click(screen.getByRole('button', { name: 'Elimina' }))
    expect(onDelete).toHaveBeenCalled()
  })
  it('“Superato” resta in vista dal giorno dell’esame', () => {
    render(<ExamList hasGrades exams={[exam({ date: toDay() })]} members={new Map()} meId="m1" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />)
    expect(names()).toEqual(['Altre azioni', 'Superato'])
  })
  it('sugli esami degli altri non c’è', () => {
    render(<ExamList hasGrades exams={[exam({ member_id: 'm2' })]} members={new Map()} meId="m1" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Altre azioni' })).toBeNull()
  })
})

describe('classifica', () => {
  it('niente “(+1)” accanto al prossimo esame', () => {
    const member = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }
    const stats = [{ member, streak: 1, best: 1, week: 60, days: new Set<string>(), nextExam: exam(), upcomingCount: 3, cfu: 0, average: null, betPoints: 0 }]
    render(<Leaderboard stats={stats as never} meId="m1" />)
    expect(screen.getByText(/Prossimo: Fisica/).textContent).not.toContain('(+')
  })
})
