// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StudyCard } from '../components/StudyCard'
import { addDays, toDay } from '../lib/dates'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const me = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }
const card = (days: number[], streak: number) =>
  render(
    <StudyCard
      me={me}
      logs={days.map((n) => ({ id: `l${n}`, member_id: 'm1', day: addDays(toDay(), n), minutes: 60 }))}
      streak={streak}
      onLog={async () => true}
      onUnlog={async () => {}}
    />,
  )

describe('serie a rischio, senza aprire niente', () => {
  it('ieri sì e oggi no: l’avviso si vede subito', () => {
    card([-1, -2], 2)
    expect(screen.getByText(/Studia oggi per non perdere la serie di 2 giorni/)).toBeTruthy()
  })
  it('oggi già fatto: nessun avviso', () => {
    card([0, -1], 2)
    expect(screen.queryByText(/non perdere/)).toBeNull()
  })
  it('senza serie: niente allarme', () => {
    card([], 0)
    expect(screen.queryByText(/non perdere/)).toBeNull()
    expect(screen.getByText('Oggi ancora niente')).toBeTruthy()
  })
})
