// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamForm } from '../components/ExamForm'
import { ExamList } from '../components/ExamList'
import { addDays, toDay } from '../lib/dates'

afterEach(cleanup)

function add(...checks: string[]) {
  const onAdd = vi.fn(async () => {})
  render(<ExamForm hasGrades onAdd={onAdd} />)
  fireEvent.click(screen.getByRole('button', { name: '+ Aggiungi un esame' }))
  fireEvent.change(screen.getByLabelText('Materia'), { target: { value: 'Fisica' } })
  fireEvent.change(screen.getByLabelText('Data'), { target: { value: addDays(toDay(), 10) } })
  for (const name of checks) {
    const button = screen.getByRole('button', { name })
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  }
  fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
  return onAdd
}

describe('scritto / orale', () => {
  it.each([
    [[], null],
    [['Scritto'], 'Scritto'],
    [['Orale'], 'Orale'],
    [['Orale', 'Scritto'], 'Scritto + orale'],
  ])('spunte %j → %s', (checks, expected) => {
    expect(add(...checks)).toHaveBeenCalledWith(expect.objectContaining({ notes: expected }))
  })

  it('non c’è più il campo note', () => {
    render(<ExamForm hasGrades onAdd={async () => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Aggiungi un esame' }))
    expect(screen.queryByPlaceholderText(/Note/)).toBeNull()
  })

  it('in lista mostra il tipo ma non le vecchie note scritte a mano', () => {
    const base = { member_id: 'm1', date: addDays(toDay(), 5), done: false, cfu: null, grade: null }
    render(
      <ExamList
        hasGrades
        exams={[
          { ...base, id: '1', title: 'A', notes: 'Orale' },
          { ...base, id: '2', title: 'B', notes: 'aula 3' },
        ]}
        members={new Map()}
        meId="m1"
        showPast={false}
        onResult={() => {}}
        onEdit={() => {}} onDelete={() => {}}
      />,
    )
    expect(screen.getByText('· Orale')).toBeTruthy()
    expect(screen.queryByText(/aula 3/)).toBeNull()
  })
})
