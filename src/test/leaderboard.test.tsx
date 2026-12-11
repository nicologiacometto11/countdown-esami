// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Leaderboard, type MemberStats } from '../components/Leaderboard'
import { weekStart } from '../lib/dates'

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

describe('la settimana, da lunedì a domenica', () => {
  // venerdì 11 dicembre 2026
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 11, 12) }))
  afterEach(() => vi.useRealTimers())

  const days = (c: HTMLElement) => [...c.querySelectorAll('.dots .day')]

  it('il lunedì della settimana di una data', () => {
    expect(weekStart('2026-12-11')).toBe('2026-12-07')
    expect(weekStart('2026-12-07')).toBe('2026-12-07')
    expect(weekStart('2026-12-13')).toBe('2026-12-07') // la domenica chiude la settimana
  })
  it('va da lunedì a domenica, con oggi al suo posto e i giorni futuri spenti', () => {
    const { container } = render(<Leaderboard stats={[stats(null, 0)]} meId="x" />)
    expect(days(container).map((d) => d.textContent)).toEqual(['L', 'M', 'M', 'G', 'V', 'S', 'D'])
    expect(days(container)[4].classList.contains('today')).toBe(true)
    expect(days(container).map((d) => d.classList.contains('future'))).toEqual([false, false, false, false, false, true, true])
  })
  it('sbiadisce chi non ha studiato questa settimana e non ha una serie in corso', () => {
    const who = (name: string, over: Partial<MemberStats>) => ({ ...stats(null, 0), member: { id: name, name, emoji: '🐼', color: '#f00' }, ...over })
    const { container } = render(
      <Leaderboard stats={[who('Anna', { days: new Set(['2026-12-05']) }), who('Bea', { days: new Set(['2026-12-08']) })]} meId="x" />,
    )
    const idle = Object.fromEntries([...container.querySelectorAll('.board-row')].map((r) => [r.querySelector('.board-name')!.textContent, r.classList.contains('idle')]))
    expect(idle).toEqual({ Anna: true, Bea: false })
  })
  it('il lunedì mattina chi ha studiato ieri non è sbiadito', () => {
    vi.setSystemTime(new Date(2026, 11, 14, 8))
    const { container } = render(<Leaderboard stats={[{ ...stats(null, 0), streak: 3, days: new Set(['2026-12-13']) }]} meId="x" />)
    expect(container.querySelector('.board-row')!.classList.contains('idle')).toBe(false)
  })
})
