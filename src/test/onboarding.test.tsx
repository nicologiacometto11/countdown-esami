// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COLORS, EMOJIS, Onboarding } from '../components/Onboarding'
import type { Member } from '../lib/types'

afterEach(cleanup)

const member = (i: number, emoji = EMOJIS[i], color = COLORS[i]): Member => ({ id: String(i), name: `P${i}`, emoji, color })
const emojiButton = (e: string) => screen.getByRole('button', { name: e }) as HTMLButtonElement
const colorButton = (c: string) => screen.getByRole('button', { name: `Colore ${c}` }) as HTMLButtonElement
const create = () => {
  const onCreate = vi.fn(async () => {})
  return {
    onCreate,
    submit: () => {
      fireEvent.change(screen.getByPlaceholderText('Il tuo nome'), { target: { value: 'Nuovo' } })
      fireEvent.click(screen.getByRole('button', { name: 'Entra' }))
    },
  }
}

describe('emoji e colori unici', () => {
  it('quelli già presi sono bloccati e la scelta parte dal primo libero', () => {
    const { onCreate, submit } = create()
    // il primo profilo ha preso la seconda emoji e il secondo colore
    render(<Onboarding members={[member(0, EMOJIS[0], COLORS[1])]} onPick={() => {}} onCreate={onCreate} />)
    expect(emojiButton(EMOJIS[0]).disabled).toBe(true)
    expect(colorButton(COLORS[1]).disabled).toBe(true)
    submit()
    expect(onCreate).toHaveBeenCalledWith({ name: 'Nuovo', emoji: EMOJIS[1], color: COLORS[0] })
  })

  it('se qualcuno prende la tua scelta mentre compili, passa a una libera', () => {
    const { onCreate, submit } = create()
    const { rerender } = render(<Onboarding members={[]} onPick={() => {}} onCreate={onCreate} />)
    fireEvent.click(emojiButton(EMOJIS[3]))
    fireEvent.click(colorButton(COLORS[3]))
    rerender(<Onboarding members={[member(3)]} onPick={() => {}} onCreate={onCreate} />)
    submit()
    expect(onCreate).toHaveBeenCalledWith({ name: 'Nuovo', emoji: EMOJIS[0], color: COLORS[0] })
  })

  it('bastano per almeno 16 persone, e oltre si possono ripetere', () => {
    expect(new Set(EMOJIS).size).toBeGreaterThanOrEqual(16)
    expect(new Set(COLORS).size).toBeGreaterThanOrEqual(16)
    render(<Onboarding members={COLORS.map((c, i) => member(i, EMOJIS[i], c))} onPick={() => {}} onCreate={async () => {}} />)
    expect(colorButton(COLORS[0]).disabled).toBe(false)
  })
})
