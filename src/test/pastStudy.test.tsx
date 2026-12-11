// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { ExamList } from '../components/ExamList'
import { addDays, toDay } from '../lib/dates'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const exam = (over: object) => ({ id: 'e', member_id: 'me', title: 'Fisica', date: addDays(toDay(), -30), notes: null, done: true, cfu: 6, grade: 27, ...over })

describe('Studia con l’AI e gli esami passati', () => {
  it('tra i passati il pulsante non c’è, né sui miei né su quelli degli altri', () => {
    render(
      <ExamList hasGrades exams={[exam({}), exam({ id: '2', member_id: 'bea' })]} members={new Map()} meId="me" showPast
        onStudy={() => {}} materials={() => 3} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />,
    )
    expect(screen.queryByRole('button', { name: /Studia/ })).toBeNull()
  })
  it('i materiali di chi l’ha già dato restano per chi deve ancora darlo', async () => {
    localStorage.setItem(
      'countdown-esami:demo',
      JSON.stringify({
        members: [{ id: 'me', name: 'Anna', emoji: '🦊', color: '#f00' }, { id: 'bea', name: 'Bea', emoji: '🐼', color: '#00f' }],
        exams: [exam({ id: 'hers', member_id: 'bea' }), exam({ id: 'mine', title: 'FISICA', date: addDays(toDay(), 20), done: false, grade: null })],
        logs: [],
      }),
    )
    localStorage.setItem(
      'countdown-esami:demo:study',
      JSON.stringify({ sets: [{ id: 's', exam_id: 'hers', member_id: 'bea', kind: 'flashcards', title: 'Onde di Bea', topic: null, content: [{ fronte: 'a', retro: 'b' }], created_at: new Date().toISOString() }] }),
    )
    localStorage.setItem('countdown-esami:me', 'me')
    localStorage.setItem('countdown-esami:demo:pin:me', '1234')
    localStorage.setItem('countdown-esami:guide-seen', 'si')
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /Ripassa · 1 materiale/ }))
    expect(await screen.findByText('Onde di Bea')).toBeTruthy()
  })
})
