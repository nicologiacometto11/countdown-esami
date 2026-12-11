// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CfuProgress } from '../components/CfuProgress'
import { Help } from '../components/Help'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const locked = () => document.body.style.position === 'fixed'

describe('con un pannello aperto la pagina dietro sta ferma', () => {
  it('libretto', () => {
    render(<CfuProgress cfu={9} exams={[]} />)
    expect(locked()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: /CFU/ }))
    expect(locked()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(locked()).toBe(false)
  })
  it('guida', () => {
    render(<Help />)
    expect(locked()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(locked()).toBe(false)
  })
})
