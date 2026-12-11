// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WeekWinner } from '../components/WeekWinner'
import { lastWeekWinners } from '../lib/study'

afterEach(cleanup)

// venerdì 11 dicembre 2026: la settimana scorsa va da lunedì 30 novembre a domenica 6 dicembre
const today = '2026-12-11'
const log = (member_id: string, day: string, minutes: number) => ({ id: member_id + day, member_id, day, minutes })
const anna = { id: 'a', name: 'Anna', emoji: '🦊', color: '#f00' }
const bea = { id: 'b', name: 'Bea', emoji: '🐼', color: '#00f' }

describe('vincitore della settimana scorsa', () => {
  it('somma solo da lunedì a domenica della settimana prima', () => {
    const logs = [
      log('a', '2026-11-30', 60),
      log('a', '2026-12-06', 60),
      log('b', '2026-12-01', 90),
      log('b', '2026-11-29', 600), // domenica di due settimane fa
      log('b', '2026-12-07', 600), // questa settimana
    ]
    expect(lastWeekWinners(logs, ['a', 'b'], today)).toEqual({ ids: ['a'], minutes: 120 })
  })
  it('pari merito, tetto di 18 ore, e nessuno se non ha studiato nessuno', () => {
    expect(lastWeekWinners([log('a', '2026-12-01', 5000), log('b', '2026-12-02', 1080)], ['a', 'b'], today)).toEqual({
      ids: ['a', 'b'],
      minutes: 1080,
    })
    expect(lastWeekWinners([log('a', '2026-12-08', 60)], ['a', 'b'], today)).toBeNull()
    expect(lastWeekWinners([log('sparito', '2026-12-01', 60)], ['a'], today)).toBeNull()
  })
  it('lo dice col nome, o "tu", e porta alla classifica', () => {
    const onOpen = vi.fn()
    const view = (meId: string, ids: string[]) =>
      render(<WeekWinner winners={{ ids, minutes: 720 }} members={new Map([['a', anna], ['b', bea]])} meId={meId} onOpen={onOpen} />)
    const text = () => screen.getByRole('button').textContent
    view('a', ['b']).unmount()
    view('a', ['b'])
    expect(text()).toBe('🏆La settimana scorsa ha vinto Bea con 12h')
    fireEvent.click(screen.getByRole('button'))
    expect(onOpen).toHaveBeenCalled()
    cleanup()
    view('a', ['a'])
    expect(text()).toBe('🏆La settimana scorsa hai vinto tu con 12h')
    cleanup()
    view('a', ['a', 'b'])
    expect(text()).toBe('🏆La settimana scorsa pari merito: tu e Bea con 12h')
  })
  it('prima di pubblicare girano i test', () => {
    const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8')
    expect(workflow.indexOf('npm test')).toBeGreaterThan(0)
    expect(workflow.indexOf('npm test')).toBeLessThan(workflow.indexOf('npm run build'))
  })
})
