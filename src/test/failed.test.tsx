// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CalendarButton } from '../components/CalendarButton'
import { ExamList } from '../components/ExamList'
import { GroupNews } from '../components/GroupNews'
import { HowDidItGo } from '../components/HowDidItGo'
import { betPoints, canBet } from '../lib/bets'
import { addDays, toDay } from '../lib/dates'
import { isUndated, isUpcoming } from '../lib/exams'
import type { Bet, Exam, Member } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

const past = addDays(toDay(), -2)
const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e', member_id: 'g', title: 'Reti', date: past, notes: null, done: false, cfu: 9, grade: null, attempts: [], ...over,
})
/** com'è dopo un "non passato" senza nuova data */
const failed = (over: Partial<Exam> = {}, date = past) => exam({ date, attempts: [{ date, grade: null }], ...over })
const members = new Map<string, Member>([['g', { id: 'g', name: 'Giulia', emoji: '🐼', color: '#fff' }]])
const bet: Bet = { id: 'b', exam_id: 'e', member_id: 'm', attempt: 0, grade: 24 }
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('"Non passato"', () => {
  const setup = () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onUpdate = vi.fn()
    const onDelete = vi.fn()
    const props = { hasGrades: true, hasAttempts: true, onUpdate, onDelete }
    const view = render(<HowDidItGo exams={[exam()]} {...props} />)
    click('Non passato')
    // l'app ricarica i dati: ora l'esame risulta fallito e senza data
    view.rerender(<HowDidItGo exams={[failed()]} {...props} />)
    return { onUpdate, onDelete }
  }

  it('salva il tentativo senza cancellare l’esame e chiede quando lo riprovi', () => {
    const { onUpdate, onDelete } = setup()
    expect(onUpdate).toHaveBeenCalledWith(expect.anything(), { attempts: [{ date: past, grade: null }] })
    expect(onDelete).not.toHaveBeenCalled()
    type('Quando lo riprovi?', addDays(toDay(), 40))
    click('Salva')
    expect(onUpdate).toHaveBeenLastCalledWith(expect.anything(), { date: addDays(toDay(), 40) })
    expect(screen.queryByLabelText('Quando lo riprovi?')).toBeNull()
  })
  it('si può saltare', () => {
    const { onUpdate } = setup()
    click('Salta')
    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Reti')).toBeNull()
  })
  it('"fammi consolare" è una scelta, spenta di partenza', () => {
    const { onUpdate } = setup()
    const button = screen.getByRole('button', { name: 'Fammi consolare 🍺' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(onUpdate).toHaveBeenLastCalledWith(expect.anything(), { attempts: [{ date: past, grade: null, console: true }] })
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('esame con data da decidere', () => {
  it('è senza data anche se fallito il giorno stesso, e torna datato con il nuovo appello', () => {
    const today = failed({}, toDay())
    expect(isUndated(today)).toBe(true)
    expect(isUpcoming(today)).toBe(false)
    expect(canBet(today)).toBe(false)
    const again = { ...today, date: addDays(toDay(), 30) }
    expect(isUndated(again)).toBe(false)
    expect(canBet(again)).toBe(true) // nuovo appello: si riaprono
  })
  it('resta in lista con "data da decidere", senza "Superato" e senza richiedere com’è andata', () => {
    const e = failed({ member_id: 'me' })
    const { container } = render(
      <ExamList hasGrades hasAttempts exams={[e]} members={members} meId="me" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />,
    )
    expect(container.textContent).toContain('Data da decidere')
    expect(container.textContent).toContain('non passato')
    expect(screen.queryByRole('button', { name: 'Superato' })).toBeNull()
    cleanup()
    render(<HowDidItGo exams={[e]} hasGrades hasAttempts onUpdate={() => {}} onDelete={() => {}} />)
    expect(screen.queryByText('Reti')).toBeNull()
  })
  it('si può modificare senza inventare una data', () => {
    const onEdit = vi.fn()
    const e = failed({ member_id: 'me' })
    render(<ExamList hasGrades exams={[e]} members={members} meId="me" showPast={false} onResult={() => {}} onEdit={onEdit} onDelete={() => {}} />)
    click('Altre azioni')
    click('Modifica')
    expect((screen.getByLabelText('Data') as HTMLInputElement).value).toBe('')
    click('Salva')
    expect(onEdit).toHaveBeenCalledWith(e, expect.objectContaining({ date: past }))
  })
  it('non finisce nel calendario', () => {
    render(<CalendarButton exams={[failed({}, toDay())]} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('scommesse e privacy', () => {
  it('con un "non passato" nessuno prende punti', () => {
    expect(betPoints([failed()], [bet]).size).toBe(0)
  })
  it('lo dice sull’esame', () => {
    const { container } = render(
      <ExamList hasGrades exams={[failed()]} members={members} meId="me" showPast={false} bets={[bet]} onBet={() => {}} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />,
    )
    expect(container.textContent).toContain('Scommesse chiuse: nessun punto')
  })
  it('non diventa una notizia, a meno di chiedere di essere consolati', () => {
    const quiet = render(<GroupNews exams={[failed()]} members={members} meId="me" />)
    expect(quiet.container.textContent).toBe('')
    cleanup()
    const loud = render(
      <GroupNews exams={[failed({ attempts: [{ date: past, grade: null, console: true }] })]} members={members} meId="me" />,
    )
    expect(loud.container.textContent).toContain('Giulia cerca consolazione dopo Reti 🍺')
  })
})
