// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GroupNews } from '../components/GroupNews'
import { StudyToday } from '../components/StudyToday'
import { addDays, toDay } from '../lib/dates'
import { minutesBetween } from '../lib/study'
import type { Bet, Exam, Member, StudyLog } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('orario di inizio e fine', () => {
  it('calcola la durata, anche oltre mezzanotte', () => {
    expect(minutesBetween('09:15', '11:45')).toBe(150)
    expect(minutesBetween('22:00', '01:00')).toBe(180)
    expect(minutesBetween('10:00', '10:00')).toBe(0)
    expect(minutesBetween('', '10:00')).toBe(0)
  })

  const study = (logs: StudyLog[] = []) => {
    const onLog = vi.fn(async () => {})
    render(<StudyToday me={{ id: 'm1', name: 'A', emoji: '🦊', color: '#fff' }} logs={logs} streak={0} onLog={onLog} onUnlog={async () => {}} />)
    return onLog
  }
  const times = (from: string, to: string) => {
    fireEvent.change(screen.getByLabelText('Dalle'), { target: { value: from } })
    fireEvent.change(screen.getByLabelText('Alle'), { target: { value: to } })
  }
  const add = () => screen.getByRole('button', { name: 'Aggiungi' }) as HTMLButtonElement

  it('mostra quanto hai studiato e lo salva', () => {
    const onLog = study()
    times('14:00', '16:30')
    expect(screen.getByText('= 2h 30m')).toBeTruthy()
    fireEvent.click(add())
    expect(onLog).toHaveBeenCalledWith(toDay(), 150)
    expect((screen.getByLabelText('Dalle') as HTMLInputElement).value).toBe('')
  })
  it('una seconda sessione si somma', () => {
    const onLog = study([{ id: 'l', member_id: 'm1', day: toDay(), minutes: 120 }])
    times('17:00', '18:00')
    fireEvent.click(add())
    expect(onLog).toHaveBeenCalledWith(toDay(), 180)
  })
  it('la somma non può superare le 18 ore', () => {
    study([{ id: 'l', member_id: 'm1', day: toDay(), minutes: 1000 }])
    times('08:00', '10:00')
    expect(add().disabled).toBe(true)
  })
})

describe('esito delle scommesse in cima', () => {
  const members = new Map<string, Member>(
    [['me', 'Io'], ['g', 'Giulia'], ['m', 'Marco']].map(([id, name]) => [id, { id, name, emoji: '🐼', color: '#fff' }]),
  )
  const exam = (over: Partial<Exam> = {}): Exam => ({
    id: 'e', member_id: 'g', title: 'Reti', date: addDays(toDay(), -1), notes: null, done: true, cfu: 9, grade: 28, ...over,
  })
  const bet = (member_id: string, grade: number): Bet => ({ id: member_id, exam_id: 'e', member_id, attempt: 0, grade })
  const news = (bets: Bet[], exams = [exam()]) => {
    const { container } = render(<GroupNews exams={exams} bets={bets} members={members} meId="me" />)
    return container.textContent
  }

  it('se vinci te lo dice, con i punti, al posto del semplice "ha superato"', () => {
    const text = news([bet('me', 27), bet('m', 24)])
    expect(text).toContain('Hai vinto la scommessa! Giulia ha preso 28 in Reti, tu avevi detto 27. +1 punto')
    expect(text).not.toContain('ha superato')
  })
  it('se indovini sono 3 punti', () => {
    expect(news([bet('me', 28)])).toContain('+3 punti')
  })
  it('se perdi dice chi ha vinto', () => {
    expect(news([bet('me', 20), bet('m', 27)])).toContain('Giulia ha preso 28 in Reti: vince Marco (27)')
  })
  it('vale anche per un voto rifiutato', () => {
    const rejected = exam({ done: false, grade: null, date: addDays(toDay(), 30), attempts: [{ date: addDays(toDay(), -3), grade: 22 }] })
    expect(news([bet('me', 22)], [rejected])).toContain('ha preso 22 in Reti')
  })
  it('chi non ha scommesso vede solo la notizia normale', () => {
    const text = news([bet('m', 27)])
    expect(text).toContain('Giulia ha superato Reti')
    expect(text).not.toContain('scommessa')
  })
})
