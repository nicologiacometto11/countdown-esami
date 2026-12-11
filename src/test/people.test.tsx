// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PeopleFilter } from '../components/PeopleFilter'

afterEach(cleanup)

const members = [
  { id: 'a', name: 'Nicolò', emoji: '🦊', color: '#7c9cff' },
  { id: 'b', name: 'Giorgia', emoji: '🐼', color: '#ff7c9c' },
]

describe('filtro a faccine', () => {
  it('mostra Tutti più una faccina per persona, con il selezionato acceso', () => {
    render(<PeopleFilter members={members} value="b" onChange={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['👥Tutti', '🦊Nicolò', '🐼Giorgia'])
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true'])
  })
  it('un tocco filtra', () => {
    const onChange = vi.fn()
    render(<PeopleFilter members={members} value="all" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nicolò' }))
    expect(onChange).toHaveBeenCalledWith('a')
    fireEvent.click(screen.getByRole('button', { name: 'Tutti' }))
    expect(onChange).toHaveBeenCalledWith('all')
  })
})
