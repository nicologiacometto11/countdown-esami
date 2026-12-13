// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { addDays, toDay } from '../lib/dates'

const KEY = 'countdown-esami:demo'
const saved = () => JSON.parse(localStorage.getItem(KEY)!)
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(over: Record<string, unknown> = {}) {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      members: [{ id: 'a', name: 'Anna', emoji: '🦊', color: '#7c9cff' }],
      exams: [{ id: 'e', member_id: 'a', title: 'Fisica', date: addDays(toDay(), 5), notes: null, done: false, cfu: 9, grade: null, attempts: [], ...over }],
      logs: [],
      bets: [],
    }),
  )
  localStorage.setItem('countdown-esami:me', 'a')
  localStorage.setItem(`${KEY}:pin:a`, '1234')
  render(<App />)
  await wait(10)
}
const click = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }))
  await wait(10)
}
const undo = () => screen.queryByRole('button', { name: 'Annulla' })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.spyOn(window, 'confirm')
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('barra Annulla', () => {
  it('eliminare non chiede conferma, nasconde subito e si può annullare', async () => {
    await open()
    await click('Esami')
    await click('Altre azioni')
    await click('Elimina')
    expect(window.confirm).not.toHaveBeenCalled()
    expect(screen.queryByText('Fisica')).toBeNull()
    expect(saved().exams).toHaveLength(1) // non ancora cancellato davvero
    await click('Annulla')
    expect(screen.getAllByText('Fisica').length).toBeGreaterThan(0)
    await wait(6000)
    expect(saved().exams).toHaveLength(1)
  })
  it('dopo 5 secondi la barra sparisce e l’esame è cancellato', async () => {
    await open()
    await click('Esami')
    await click('Altre azioni')
    await click('Elimina')
    await wait(4500)
    expect(undo()).toBeTruthy()
    await wait(1000)
    expect(undo()).toBeNull()
    expect(saved().exams).toHaveLength(0)
  })
  it('se chiudi l’app prima, l’eliminazione vale lo stesso', async () => {
    await open()
    await click('Esami')
    await click('Altre azioni')
    await click('Elimina')
    act(() => void window.dispatchEvent(new Event('pagehide')))
    await wait(10)
    expect(saved().exams).toHaveLength(0)
  })
  it('annulla un "non passato"', async () => {
    await open({ date: addDays(toDay(), -2) })
    await click('Non passato')
    expect(saved().exams[0].attempts).toHaveLength(1)
    await click('Annulla')
    expect(saved().exams[0].attempts).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Non passato' })).toBeTruthy()
  })
  it('annulla un "spostato"', async () => {
    const date = addDays(toDay(), -2)
    await open({ date })
    await click('Spostato')
    fireEvent.change(screen.getByLabelText('Nuova data'), { target: { value: addDays(toDay(), 9) } })
    await click('Salva')
    await click('Annulla')
    expect(saved().exams[0].date).toBe(date)
  })
  it('annulla lo studio segnato per sbaglio', async () => {
    await open()
    await click('Segna a mano')
    await click('1h')
    expect(saved().logs).toHaveLength(1)
    fireEvent.click(document.querySelector('.undo-bar button')!)
    await wait(10)
    expect(saved().logs).toHaveLength(0)
  })
})
