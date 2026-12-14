// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CfuProgress } from '../components/CfuProgress'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

function open() {
  render(<CfuProgress cfu={9} exams={[]} />)
  fireEvent.click(screen.getByRole('button', { name: /CFU/ }))
  return screen.getByRole('dialog')
}

/** trascina il dito da y=100 di `dy` pixel, in `ms` millisecondi */
function drag(el: HTMLElement, dy: number, ms: number) {
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
  fireEvent.touchStart(el, { touches: [{ clientY: 100 }] })
  fireEvent.touchMove(el, { touches: [{ clientY: 100 + dy }] })
  now.mockReturnValue(1000 + ms)
  fireEvent.touchEnd(el, { touches: [] })
}

describe('libretto: si chiude trascinandolo giù', () => {
  it('un trascinamento lungo lo chiude', () => {
    drag(open(), 200, 800)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('anche un colpo veloce', () => {
    drag(open(), 70, 80)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('un trascinamento corto e lento no, e torna al suo posto', () => {
    const sheet = open()
    drag(sheet, 70, 800)
    expect(screen.queryByRole('dialog')).not.toBeNull()
    expect(sheet.style.transform).toBe('')
  })
  it('se si è scorso in basso, trascinare serve a risalire e non chiude', () => {
    const sheet = open()
    sheet.scrollTop = 300
    drag(sheet, 250, 100)
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
  it('di lato (per scorrere il calendario) non chiude', () => {
    const sheet = open()
    vi.spyOn(performance, 'now').mockReturnValue(1000)
    fireEvent.touchStart(sheet, { touches: [{ clientX: 300, clientY: 100 }] })
    fireEvent.touchMove(sheet, { touches: [{ clientX: 60, clientY: 260 }] })
    fireEvent.touchEnd(sheet, { touches: [] })
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
  it('verso l’alto scorre normalmente', () => {
    const sheet = open()
    drag(sheet, -250, 100)
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
})
