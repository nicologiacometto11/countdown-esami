// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StudyHistory } from '../components/StudyHistory'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-14T12:00:00'))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const log = (day: string, minutes: number) => ({ id: day, member_id: 'm1', day, minutes })
const logs = [log('2025-03-10', 60), log('2026-11-30', 45), log('2026-12-01', 30), log('2026-12-02', 150), log('2026-12-14', 400)]
const open = () => {
  render(<StudyHistory logs={logs} color="#f00" />)
  fireEvent.click(screen.getByRole('button', { name: /giorni di studio/ }))
  return screen.getByRole('dialog')
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const day = (name: RegExp) => screen.getByRole('button', { name })

describe('i miei giorni di studio', () => {
  it('parte dal mese corrente: giorni, ore e serie migliore', () => {
    const text = open().textContent!
    expect(text).toContain('dicembre 2026')
    expect(text).toContain('3giorni')
    expect(text).toContain('9h 40m')
    expect(text).toContain('2serie migliore')
  })
  it('più si studia più il quadratino è acceso, e toccandolo dice quanto', () => {
    open()
    expect(day(/^1 dic/).className).toContain('l1')
    expect(day(/^2 dic/).className).toContain('l2')
    expect(day(/14 dic/).className).toContain('l4')
    expect(day(/^3 dic/).className).toContain('l0')
    fireEvent.click(day(/^2 dic/))
    expect(screen.getByRole('status').textContent).toContain('2h 30m')
  })
  it('si va ai mesi prima, non nel futuro', () => {
    open()
    expect((screen.getByRole('button', { name: 'Dopo' }) as HTMLButtonElement).disabled).toBe(true)
    click('Prima')
    expect(screen.getByRole('dialog').textContent).toContain('novembre 2026')
    expect(screen.getByRole('dialog').textContent).toContain('45 min')
  })
  it('vista anno, fino al primo anno con qualcosa', () => {
    open()
    click('Anno')
    const text = () => screen.getByRole('dialog').textContent!
    expect(text()).toContain('2026')
    expect(text()).toContain('4giorni')
    expect(screen.getAllByRole('button', { name: /\d (gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)/ })).toHaveLength(365)
    click('Prima')
    expect(text()).toContain('1giorno')
    expect((screen.getByRole('button', { name: 'Prima' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
