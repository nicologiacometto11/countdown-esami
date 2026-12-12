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
    click(/Ho finito/)
    expect(screen.getByText('Hai studiato davvero 45 min?')).toBeTruthy()
    expect(onLog).not.toHaveBeenCalled()
    await act(async () => click('Sì, segna'))
    expect(onLog).toHaveBeenCalledWith('2026-12-11', 75)
    expect(screen.queryByRole('timer')).toBeNull()
  })
  it('dimenticato acceso: si corregge il tempo prima di segnarlo', async () => {
    const { onLog } = card(undefined, 30)
    click(/Inizia a studiare/)
    wait(14 * 60)
    click(/Ho finito/)
    expect(screen.getByText('Hai studiato davvero 14h?')).toBeTruthy()
    click('No, correggo')
    const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
    expect([field('Ore').value, field('Minuti').value]).toEqual(['14', '0'])
    fireEvent.change(field('Ore'), { target: { value: '2' } })
    fireEvent.change(field('Minuti'), { target: { value: '15' } })
    await act(async () => click('Segna'))
    expect(onLog).toHaveBeenCalledWith('2026-12-11', 30 + 135)
    expect(screen.queryByRole('timer')).toBeNull()
  })
  it('con zero non si segna niente', () => {
    card()
    click(/Inizia a studiare/)
    wait(45)
    click(/Ho finito/)
    click('No, correggo')
    fireEvent.change(screen.getByLabelText('Minuti'), { target: { value: '0' } })
    expect((screen.getByRole('button', { name: 'Segna' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('mentre si risponde il tempo è fermo, e si può tornare al timer', () => {
    card()
    click(/Inizia a studiare/)
    wait(10)
    click(/Ho finito/)
    wait(5)
    expect(screen.getByRole('timer').textContent).toBe('0:10:00')
    click('Torna al timer')
    wait(1)
    expect(screen.getByRole('timer').textContent).toBe('0:16:00')
  })
  it('la domanda resta anche se si chiude l’app', () => {
    const first = card()
    click(/Inizia a studiare/)
    wait(50)
    click(/Ho finito/)
    first.unmount()
    wait(600)
    card()
    expect(screen.getByText('Hai studiato davvero 50 min?')).toBeTruthy()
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
