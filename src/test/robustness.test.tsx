// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ExamList } from '../components/ExamList'
import { Onboarding } from '../components/Onboarding'
import { addDays, toDay } from '../lib/dates'
import { saveSnapshot } from '../lib/offline'
import { store } from '../lib/store'
import type { Exam, Snapshot } from '../lib/types'

const TIMER = 'countdown-esami:timer:m1'
const exam = (id: string, member_id: string, title: string, days: number, over: Partial<Exam> = {}): Exam => ({
  id, member_id, title, date: addDays(toDay(), days), notes: null, done: false, cfu: 9, grade: null, ...over,
})
const snapshot: Snapshot = {
  members: [
    { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' },
    { id: 'm2', name: 'Bruno', emoji: '🐼', color: '#00f' },
  ],
  exams: [exam('e1', 'm1', 'Latino', 20), exam('e2', 'm2', 'Fisica', 30)],
  logs: [],
  hasGrades: true,
}

const offline = () => Promise.reject(new TypeError('Failed to fetch'))
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const tab = (name: string) => click(new RegExp(`${name}$`))

beforeEach(() => {
  localStorage.setItem('countdown-esami:me', 'm1')
  localStorage.setItem('countdown-esami:guide-seen', 'si')
  vi.spyOn(store, 'load').mockResolvedValue(snapshot)
  vi.spyOn(store, 'hasPin').mockResolvedValue(true)
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

const open = async () => {
  render(<App />)
  await screen.findByRole('button', { name: /Oggi$/ })
}

describe('salvataggio fallito: non si perde niente', () => {
  it('il timer resta, fermo, e si può riprovare', async () => {
    const start = Date.now() - 80 * 60_000
    localStorage.setItem(TIMER, String(start))
    const log = vi.spyOn(store, 'logStudy').mockImplementationOnce(offline).mockResolvedValue()
    await open()
    click('■ Ho finito')
    click('Sì, segna')
    const retry = await screen.findByRole('button', { name: 'Riprova a salvare' })
    expect(localStorage.getItem(TIMER)).toBe(String(start))
    expect(screen.getByRole('timer').textContent).toBe('1:20:00')
    expect(screen.queryByText('Studio segnato')).toBeNull()

    fireEvent.click(retry)
    await screen.findByText('Studio segnato')
    expect(log).toHaveBeenLastCalledWith('m1', toDay(new Date(start)), 80)
    expect(localStorage.getItem(TIMER)).toBeNull()
  })

  it('il modulo del nuovo esame resta compilato', async () => {
    vi.spyOn(store, 'addExam').mockImplementation(offline)
    await open()
    tab('Esami')
    click('+ Aggiungi un esame')
    type('Materia', 'Greco')
    type('Data', addDays(toDay(), 10))
    click('Salva')
    await screen.findByText(/⚠️/)
    expect((screen.getByLabelText('Materia') as HTMLInputElement).value).toBe('Greco')
  })

  it('anche la modifica di un esame resta aperta', async () => {
    const onEdit = vi.fn().mockResolvedValue(false)
    const members = new Map(snapshot.members.map((m) => [m.id, m]))
    render(<ExamList hasGrades exams={[snapshot.exams[0]]} members={members} meId="m1" showPast={false} onResult={() => {}} onEdit={onEdit} onDelete={() => {}} />)
    click('Altre azioni')
    click('Modifica')
    type('Materia', 'Greco')
    click('Salva')
    await vi.waitFor(() => expect(onEdit).toHaveBeenCalled())
    await Promise.resolve()
    expect((screen.getByLabelText('Materia') as HTMLInputElement).value).toBe('Greco')
  })

  it('un errore del database si vede, non passa per "sei offline"', async () => {
    saveSnapshot(snapshot)
    vi.mocked(store.load).mockRejectedValue(Object.assign(new Error('permission denied'), { code: '42501' }))
    await open()
    expect(await screen.findByText(/permission denied/)).toBeTruthy()
    expect(screen.queryByText(/Sei offline/)).toBeNull()
  })
})

describe('quello che si cerca si vede', () => {
  it('da "Oggi" si arriva sugli esami in arrivo di tutti, anche se prima guardavo i passati', async () => {
    await open()
    tab('Esami')
    click(/Passati/)
    click(/Bruno/)
    tab('Oggi')
    click('Tutti gli esami ›')
    expect(screen.getByRole('button', { name: /Passati/ }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('Latino')).toBeTruthy()
    expect(screen.getByText('Fisica')).toBeTruthy()
  })

  it('aggiunto un esame mentre guardo un amico, si torna a vederlo', async () => {
    const add = vi.spyOn(store, 'addExam').mockResolvedValue()
    await open()
    tab('Esami')
    click(/Bruno/)
    click('+ Aggiungi un esame')
    type('Materia', 'Greco')
    type('Data', addDays(toDay(), 10))
    click('Salva')
    await vi.waitFor(() => expect(add).toHaveBeenCalled())
    expect(screen.getByText('Latino')).toBeTruthy()
  })
})

describe('barra in basso', () => {
  it('dice allo stile su quale scheda far scivolare la goccia', async () => {
    await open()
    const nav = screen.getByRole('navigation', { name: 'Sezioni' })
    expect(nav.style.getPropertyValue('--tab')).toBe('0')
    tab('Classifica')
    expect(nav.style.getPropertyValue('--tab')).toBe('2')
  })
})

describe('profili', () => {
  it('non si può creare un doppione cambiando solo le maiuscole', async () => {
    const onCreate = vi.fn()
    render(<Onboarding members={snapshot.members} onPick={() => {}} onCreate={onCreate} />)
    fireEvent.change(screen.getByPlaceholderText('Il tuo nome'), { target: { value: ' anna ' } })
    click('Entra')
    expect(await screen.findByText('Esiste già qualcuno con questo nome')).toBeTruthy()
    expect(onCreate).not.toHaveBeenCalled()
  })
})
