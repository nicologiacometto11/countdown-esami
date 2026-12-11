// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StudyCard } from '../components/StudyCard'

const me = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

// venerdì 11 dicembre 2026, ore 10
beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 11, 10) }))
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

const card = (onLog = vi.fn(async () => {}), minutes = 0) => {
  const logs = minutes ? [{ id: 'l', member_id: 'm1', day: '2026-12-11', minutes }] : []
  return { onLog, ...render(<StudyCard me={me} logs={logs} streak={0} onLog={onLog} onUnlog={async () => {}} />) }
}
const wait = (min: number) => act(() => void vi.advanceTimersByTime(min * 60_000))

describe('timer di studio', () => {
  it('parte, conta e alla fine somma i minuti a quelli di oggi', async () => {
    const { onLog } = card(undefined, 30)
    click(/Inizia a studiare/)
    wait(45)
    expect(screen.getByRole('timer').textContent).toBe('0:45:00')
    await act(async () => click(/Ho finito/))
    expect(onLog).toHaveBeenCalledWith('2026-12-11', 75)
    expect(screen.queryByRole('timer')).toBeNull()
  })
  it('continua anche se si chiude l’app', () => {
    card().unmount()
    const first = card()
    click(/Inizia a studiare/)
    first.unmount()
    wait(20)
    card()
    expect(screen.getByRole('timer').textContent).toBe('0:20:00')
  })
  it('meno di un minuto non si segna', () => {
    const { onLog } = card()
    click(/Inizia a studiare/)
    click(/Ho finito/)
    expect(onLog).not.toHaveBeenCalled()
  })
  it('a mano resta tutto quello di prima, a scomparsa', () => {
    card()
    expect(screen.queryByText('Hai studiato oggi?')).toBeNull()
    click('Segna a mano')
    expect(screen.getByText('Hai studiato oggi?')).toBeTruthy()
  })
})
