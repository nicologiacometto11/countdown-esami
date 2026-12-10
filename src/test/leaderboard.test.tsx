// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Leaderboard, type MemberStats } from '../components/Leaderboard'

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
