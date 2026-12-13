// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GroupNews } from '../components/GroupNews'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const members = new Map([
  ['me', { id: 'me', name: 'Io', emoji: '🦊', color: '#fff' }],
  ['g', { id: 'g', name: 'Giulia', emoji: '🐼', color: '#f00' }],
])
const exam = (id: string, title: string, daysAgo: number, over: Partial<Exam> = {}): Exam => ({
  id, member_id: 'g', title, date: addDays(toDay(), -daysAgo), notes: null, done: true, cfu: 9, grade: 28, ...over,
})
const news = (exams: Exam[]) => render(<GroupNews exams={exams} members={members} meId="me" />)
const lines = () => screen.queryAllByRole('listitem').map((li) => li.querySelector('span')!.textContent)

describe('notizie del gruppo', () => {
  it('“ha superato” resta 5 giorni, la consolazione 3', () => {
    const fail = (id: string, days: number): Exam =>
      exam(id, `Bocciato${days}`, 0, { done: false, date: addDays(toDay(), 30), attempts: [{ date: addDays(toDay(), -days), grade: null, console: true }] })
    news([exam('1', 'Cinque', 5), exam('2', 'Sei', 6), fail('3', 3), fail('4', 4)])
    expect(lines()).toEqual(['🐼 Giulia cerca consolazione dopo Bocciato3 🍺', '🐼 Giulia ha superato Cinque 🎉'])
  })
  it('se il voto arriva tardi, i giorni partono da quando lo segna', () => {
    const late = new Date(Date.now() - 2 * 864e5).toISOString()
    news([exam('1', 'Reti', 20, { passed_at: late }), exam('2', 'Vecchio', 20, { passed_at: new Date(Date.now() - 9 * 864e5).toISOString() })])
    expect(lines()).toEqual(['🐼 Giulia ha superato Reti 🎉'])
  })
  it('racconta gli esami superati dagli amici, dal più recente, senza il voto', () => {
    const { container } = news([exam('1', 'Reti', 5), exam('2', 'Basi di dati', 0)])
    expect(lines()).toEqual(['🐼 Giulia ha superato Basi di dati 🎉', '🐼 Giulia ha superato Reti 🎉'])
    expect(container.textContent).not.toContain('28')
  })
  it('ignora i miei, quelli non superati, quelli vecchi e quelli con data futura', () => {
    const { container } = news([
      exam('1', 'Mio', 1, { member_id: 'me' }),
      exam('2', 'DaDare', 1, { done: false }),
      exam('3', 'Vecchio', 8),
      exam('4', 'Futuro', -2),
    ])
    expect(container.textContent).toBe('')
  })
  it('ne mostra al massimo 3', () => {
    news([1, 2, 3, 4, 5].map((i) => exam(String(i), `E${i}`, i)))
    expect(lines()).toHaveLength(3)
  })
  it('una notizia chiusa non torna', () => {
    const exams = [exam('1', 'Reti', 1)]
    const { unmount } = news(exams)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(lines()).toHaveLength(0)
    unmount()
    news(exams)
    expect(lines()).toHaveLength(0)
  })
})
