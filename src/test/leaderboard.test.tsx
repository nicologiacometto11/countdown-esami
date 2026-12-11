// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Leaderboard, type MemberStats } from '../components/Leaderboard'
import { addDays, parseDay, toDay } from '../lib/dates'

afterEach(cleanup)

const stats = (average: number | null, cfu: number): MemberStats => ({
  member: { id: 'a', name: 'Anna', emoji: '🦊', color: '#fff' },
  days: new Set(), streak: 0, best: 0, weekMinutes: 0, nextExam: undefined, upcomingCount: 0, average, cfu,
})

describe('classifica', () => {
  it('mostra la media ma non i CFU', () => {
    const { container } = render(<Leaderboard stats={[stats(27.5, 36)]} meId="a" />)
    expect(container.textContent).toContain('media 27,50')
    expect(container.textContent).not.toMatch(/CFU|36/)
  })
  it('senza voti non mostra nessuna riga della media', () => {
    const { container } = render(<Leaderboard stats={[stats(null, 6)]} meId="a" />)
    expect(container.textContent).not.toContain('🎓')
  })
})

describe('ultimi 7 giorni', () => {
  const initial = (d: string) => 'DLMMGVS'[parseDay(d).getDay()]

  it('ha l’iniziale del giorno sotto ogni quadratino, con oggi in fondo', () => {
    const today = toDay()
    const { container } = render(<Leaderboard stats={[stats(null, 0)]} meId="x" />)
    const days = [...container.querySelectorAll('.dots .day')]
    expect(days.map((d) => d.textContent)).toEqual([6, 5, 4, 3, 2, 1, 0].map((n) => initial(addDays(today, -n))))
    expect(days[6].classList.contains('today')).toBe(true)
  })
  it('sbiadisce chi non ha studiato in questi giorni', () => {
    const active = { ...stats(null, 0), member: { id: 'b', name: 'Bea', emoji: '🐼', color: '#f00' }, days: new Set([toDay()]) }
    const old = { ...stats(null, 0), days: new Set([addDays(toDay(), -10)]) }
    const { container } = render(<Leaderboard stats={[old, active]} meId="x" />)
    const rows = [...container.querySelectorAll('.board-row')]
    expect(rows.map((r) => [r.querySelector('.board-name')!.textContent, r.classList.contains('idle')])).toEqual([
      ['Anna', true],
      ['Bea', false],
    ])
  })
})
