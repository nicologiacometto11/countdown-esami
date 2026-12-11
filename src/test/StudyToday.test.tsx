// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StudyToday } from '../components/StudyToday'
import { addDays, toDay } from '../lib/dates'
import type { StudyLog } from '../lib/types'

const me = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#fff' }
const yesterday = addDays(toDay(), -1)

function setup(logs: StudyLog[] = []) {
  const onLog = vi.fn(async () => {})
  const onUnlog = vi.fn(async () => {})
  render(<StudyToday me={me} logs={logs} streak={0} onLog={onLog} onUnlog={onUnlog} />)
  return { onLog, onUnlog }
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

afterEach(cleanup)

describe('StudyToday', () => {
  it('segna lo studio di oggi', () => {
    const { onLog } = setup()
    click('1h')
    expect(onLog).toHaveBeenCalledWith(toDay(), 60)
  })

  it('permette di recuperare ieri', () => {
    const { onLog } = setup()
    click('Segna ieri')
    click('2h')
    expect(onLog).toHaveBeenCalledWith(yesterday, 120)
  })

  it('permette di recuperare ieri anche con gli orari', () => {
    const { onLog } = setup()
    click('Segna ieri')
    fireEvent.change(screen.getByLabelText('Dalle'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('Alle'), { target: { value: '10:45' } })
    click('Aggiungi')
    expect(onLog).toHaveBeenCalledWith(yesterday, 45)
  })

  it('permette di togliere ieri se segnato per sbaglio', () => {
    const { onUnlog } = setup([{ id: 'l', member_id: 'm1', day: yesterday, minutes: 60 }])
    click('Modifica ieri')
    click('Togli')
    expect(onUnlog).toHaveBeenCalledWith(yesterday)
  })
})
