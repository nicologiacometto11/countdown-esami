// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GroupNews } from '../components/GroupNews'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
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
  it('in una pillola sola si possono sfogliare tutte, con il contatore', () => {
    const { container } = news([1, 2, 3, 4, 5, 6, 7, 8].map((i) => exam(String(i), `E${i}`, 0)))
    expect(lines()).toHaveLength(8)
    expect(container.textContent).toContain('1/8')
    const list = container.querySelector('ul')!
    Object.defineProperty(list, 'clientWidth', { value: 300 })
    list.scrollLeft = 900
    fireEvent.scroll(list)
    expect(container.textContent).toContain('4/8')
  })
  it('con una sola notizia niente contatore', () => {
    const { container } = news([exam('1', 'Reti', 1)])
    expect(container.textContent).not.toContain('1/1')
  })
  it('la ✕ le chiude tutte, e non tornano', () => {
    const exams = [exam('1', 'Reti', 1), exam('2', 'Basi', 2)]
    const first = news(exams)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(lines()).toHaveLength(0)
    first.unmount()
    news(exams)
    expect(lines()).toHaveLength(0)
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

describe('le notizie scorrono da sole', () => {
  /** la pillola con un finto scorrimento largo 300 */
  function pill(n: number) {
    vi.useFakeTimers()
    const { container } = news([...Array(n)].map((_, i) => exam(String(i), `E${i}`, 0)))
    const list = container.querySelector('ul')!
    Object.defineProperty(list, 'clientWidth', { value: 300 })
    const scrollTo = vi.fn(({ left }: { left: number }) => {
      list.scrollLeft = left
      fireEvent.scroll(list)
    })
    list.scrollTo = scrollTo as never
    const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
    return { container, list, scrollTo, wait }
  }

  it('ogni 3 secondi passa alla successiva, e dopo l’ultima torna alla prima', () => {
    const { container, scrollTo, wait } = pill(3)
    wait(2900)
    expect(scrollTo).not.toHaveBeenCalled()
    wait(100)
    expect(container.textContent).toContain('2/3')
    wait(3000)
    expect(container.textContent).toContain('3/3')
    wait(3000)
    expect(container.textContent).toContain('1/3')
  })
  it('con il dito sopra sta ferma, e riparte quando lo togli', () => {
    const { list, scrollTo, wait } = pill(2)
    fireEvent.touchStart(list)
    wait(10000)
    expect(scrollTo).not.toHaveBeenCalled()
    fireEvent.touchEnd(list)
    wait(3000)
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })
  it('con una sola notizia non si muove niente', () => {
    const { scrollTo, wait } = pill(1)
    wait(10000)
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
