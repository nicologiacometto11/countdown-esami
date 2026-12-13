// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { StudyCard } from '../components/StudyCard'
import { StudyingNow } from '../components/StudyingNow'
import { store } from '../lib/store'
import type { Member } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const members = new Map<string, Member>(
  [['me', 'Io', '🦊'], ['g', 'Giulia', '🐼'], ['m', 'Marco', '🐸'], ['s', 'Sara', '🦄']].map(([id, name, emoji]) => [id, { id, name, emoji, color: '#f00' }]),
)
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const now = (...rows: [string, number][]) =>
  render(<StudyingNow studying={rows.map(([member_id, m]) => ({ member_id, started_at: ago(m) }))} members={members} meId="me" />)

describe('chi sta studiando', () => {
  it('uno: solo il nome, senza da quanto', () => {
    const { container } = now(['g', 42])
    expect(container.textContent).toContain('Giulia sta studiando')
    expect(container.textContent).not.toMatch(/\d|da /)
  })
  it('più persone insieme', () => {
    expect(now(['g', 5], ['m', 9]).container.textContent).toContain('Giulia e Marco stanno studiando')
    cleanup()
    expect(now(['g', 5], ['m', 9], ['s', 1]).container.textContent).toContain('Giulia, Marco e Sara stanno studiando')
  })
  it('non mostra me, né un timer dimenticato da più di 6 ore', () => {
    expect(now(['me', 10], ['g', 6 * 60 + 1]).container.textContent).toBe('')
  })
})

describe('il timer lo fa sapere agli altri', () => {
  const me = members.get('me')!
  const card = (onStudying: (since: number | null) => Promise<void>) =>
    render(<StudyCard me={me} logs={[]} streak={0} onLog={async () => true} onUnlog={async () => {}} onStudying={onStudying} />)
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  it('parte, si ferma con “Ho finito”, riparte con “Torna al timer”', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-13T10:00:00'))
    const start = Date.now()
    const onStudying = vi.fn(async () => {})
    card(onStudying)
    expect(onStudying).not.toHaveBeenCalled()
    click('▶ Inizia a studiare')
    expect(onStudying).toHaveBeenLastCalledWith(start)
    vi.setSystemTime(start + 30 * 60_000)
    click('■ Ho finito')
    expect(onStudying).toHaveBeenLastCalledWith(null)
    click('Torna al timer')
    expect(onStudying).toHaveBeenLastCalledWith(start)
  })
  it('se il timer era già partito lo ridice all’apertura', () => {
    localStorage.setItem('countdown-esami:timer:me', '1000')
    const onStudying = vi.fn(async () => {})
    card(onStudying)
    expect(onStudying).toHaveBeenLastCalledWith(1000)
  })
  it('se togliere non è riuscito (senza rete) ci riprova all’apertura', async () => {
    localStorage.setItem('countdown-esami:timer:me:shared', 'si')
    const onStudying = vi.fn(async () => {})
    card(onStudying)
    await vi.waitFor(() => expect(localStorage.getItem('countdown-esami:timer:me:shared')).toBeNull())
    expect(onStudying).toHaveBeenLastCalledWith(null)
  })
})

describe('in Oggi', () => {
  it('compare chi sta studiando', async () => {
    const people = [...members.values()].slice(0, 2)
    vi.spyOn(store, 'load').mockResolvedValue({ members: people, exams: [], logs: [], hasGrades: true, studying: [{ member_id: 'g', started_at: ago(3) }] })
    vi.spyOn(store, 'hasPin').mockResolvedValue(true)
    localStorage.setItem('countdown-esami:me', 'me')
    localStorage.setItem('countdown-esami:guide-seen', 'si')
    render(<App />)
    expect(await screen.findByText(/sta studiando/)).toBeTruthy()
  })
})
