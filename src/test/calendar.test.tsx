// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CalendarButton } from '../components/CalendarButton'
import { buildCalendar } from '../lib/calendar'
import { addDays, toDay } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'abc', member_id: 'm1', title: 'Analisi 2', date: '2026-12-31', notes: 'Orale', done: false, cfu: 9, grade: null, ...over,
})
const now = new Date('2026-12-10T12:00:00Z')

describe('file del calendario', () => {
  const ics = buildCalendar([exam()], now)

  it('crea un evento di tutto il giorno, anche a cavallo d’anno', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n')
    expect(ics).toContain('SUMMARY:Esame: Analisi 2 (orale)\r\n')
    expect(ics).toContain('DTSTAMP:20261210T120000Z\r\n')
  })
  it('ha un solo promemoria, il giorno prima alle 18', () => {
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(1)
    expect(ics).toContain('TRIGGER:-PT6H\r\n')
  })
  it('protegge anche il backslash', () => {
    expect(buildCalendar([exam({ title: 'A\\B', notes: null })], now)).toContain('Esame: A\\\\B')
  })
  it('usa sempre lo stesso identificativo per lo stesso esame', () => {
    expect(ics).toContain('UID:abc@countdown-esami\r\n')
  })
  it('protegge virgole e punti e virgola e spezza le righe lunghe', () => {
    const long = buildCalendar([exam({ title: 'Storia, diritto; società è '.repeat(3), notes: null })], now)
    expect(long).toContain('Storia\\, diritto\\; ')
    for (const line of long.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(long.replace(/\r\n /g, '')).toContain('società è Storia\\, diritto')
  })
})

describe('pulsante calendario', () => {
  const future = addDays(toDay(), 5)
  const exams = [
    exam({ id: '1', title: 'Futuro', date: future }),
    exam({ id: '2', title: 'Fatto', date: future, done: true }),
    exam({ id: '3', title: 'Vecchio', date: addDays(toDay(), -5) }),
    exam({ id: '4', title: 'Più avanti', date: addDays(toDay(), 30) }),
  ]
  const open = () => {
    render(<CalendarButton exams={exams} />)
    fireEvent.click(screen.getByRole('button', { name: /nel calendario/ }))
  }
  const box = (name: string) => screen.getByRole('checkbox', { name: new RegExp(name) }) as HTMLInputElement
  const download = () => {
    let blob: Blob | undefined
    URL.createObjectURL = vi.fn((b) => ((blob = b as Blob), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    return {
      click,
      text: () =>
        new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result as string)
          reader.readAsText(blob!)
        }),
    }
  }

  it('prima di aggiungere fa scegliere: tutti spuntati, solo quelli ancora da dare', () => {
    open()
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    expect(box('Futuro').checked && box('Più avanti').checked).toBe(true)
    expect(screen.queryByText(/Fatto|Vecchio/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Aggiungi 2 esami' })).toBeTruthy()
  })
  it('scarica solo quelli spuntati', async () => {
    const file = download()
    open()
    expect(file.click).not.toHaveBeenCalled()
    fireEvent.click(box('Più avanti'))
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi 1 esame' }))
    expect(file.click).toHaveBeenCalled()
    const text = await file.text()
    expect(text).toContain('Futuro')
    expect(text).not.toMatch(/Più avanti|Fatto|Vecchio/)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('senza nessuna spunta non si può aggiungere', () => {
    open()
    fireEvent.click(box('Futuro'))
    fireEvent.click(box('Più avanti'))
    expect((screen.getByRole('button', { name: 'Aggiungi 0 esami' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('si può chiudere senza aggiungere', () => {
    const file = download()
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(file.click).not.toHaveBeenCalled()
  })
  it('non compare se non hai esami da dare', () => {
    render(<CalendarButton exams={[exam({ done: true })]} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
