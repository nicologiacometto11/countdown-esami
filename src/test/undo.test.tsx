// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamList } from '../components/ExamList'
import { HowDidItGo } from '../components/HowDidItGo'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const first = '2026-09-10'
const second = addDays(toDay(), -2)
const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e', member_id: 'me', title: 'Reti', date: addDays(toDay(), 30), notes: null, done: false, cfu: 9, grade: null,
  attempts: [{ date: first, grade: 22 }, { date: second, grade: null }], ...over,
})
const UNDO = 'Annulla l’ultimo tentativo'
const list = (e: Exam, meId = 'me') => {
  const onResult = vi.fn()
  render(<ExamList hasGrades hasAttempts exams={[e]} members={new Map()} meId={meId} showPast onResult={onResult} onEdit={() => {}} onDelete={() => {}} />)
  return onResult
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('annulla l’ultimo tentativo', () => {
  it('toglie solo l’ultimo e rimette la sua data, dopo conferma', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const e = exam()
    const onResult = list(e)
    click(UNDO)
    expect(onResult).not.toHaveBeenCalled()
    click(UNDO)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onResult).toHaveBeenCalledWith(e, { attempts: [{ date: first, grade: 22 }], date: second, done: false, grade: null })
  })
  it('non c’è sugli esami degli altri, su quelli superati o senza tentativi', () => {
    list(exam(), 'altro')
    expect(screen.queryByRole('button', { name: UNDO })).toBeNull()
    cleanup()
    list(exam({ done: true, grade: 25 }))
    expect(screen.queryByRole('button', { name: UNDO })).toBeNull()
    cleanup()
    list(exam({ attempts: [] }))
    expect(screen.queryByRole('button', { name: UNDO })).toBeNull()
  })
  it('si può annullare subito, dalla domanda "Quando lo riprovi?"', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onUpdate = vi.fn()
    const e = exam({ date: second, attempts: [] })
    render(<HowDidItGo exams={[e]} hasGrades hasAttempts onUpdate={onUpdate} onDelete={() => {}} />)
    click('Non passato')
    click('Ho sbagliato')
    expect(onUpdate).toHaveBeenLastCalledWith(e, { attempts: [] })
    expect(screen.getByRole('button', { name: 'Non passato' })).toBeTruthy()
  })
})
