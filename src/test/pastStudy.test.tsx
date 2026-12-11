// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { ExamList } from '../components/ExamList'
import { StudyPanel } from '../components/StudyPanel'
import { addDays, toDay } from '../lib/dates'
import { store } from '../lib/store'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const exam = (over: object) => ({ id: 'e', member_id: 'me', title: 'Fisica', date: addDays(toDay(), -30), notes: null, done: true, cfu: 6, grade: 27, ...over })

describe('Studia con l’AI e gli esami passati', () => {
  const past = (materials: number) =>
    render(
      <ExamList hasGrades exams={[exam({}), exam({ id: '2', member_id: 'bea' })]} members={new Map()} meId="me" showPast
        onStudy={() => {}} materials={() => materials} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />,
    )
  const buttons = () => screen.queryAllByRole('button', { name: /🧠/ }).map((b) => b.textContent)

  it('tra i passati, senza materiali, non c’è nessun pulsante', () => {
    past(0)
    expect(buttons()).toEqual([])
  })
  it('se ci sono materiali restano, ma non si chiama più "Studia con l’AI"', () => {
    past(2)
    expect(buttons()).toEqual(['🧠 Materiali di studio · 2', '🧠 Materiali di studio · 2'])
  })
  it('da un mio esame passato si aprono ma non se ne creano', async () => {
    const card = [{ fronte: 'a', retro: 'b' }]
    await store.addStudySet({ exam_id: 'e', member_id: 'me', kind: 'flashcards', title: 'Vecchie carte', topic: null, content: card })
    for (const over of [{}, { done: false, grade: null }]) {
      render(<StudyPanel exam={exam(over)} exams={[exam(over)]} members={new Map()} meId="me" hidden={[]} onDelete={() => {}} onClose={() => {}} />)
      expect(await screen.findByText('Vecchie carte')).toBeTruthy()
      expect(screen.queryByLabelText('Incolla qui la risposta')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Crea' })).toBeNull()
      expect(screen.getByText(/non se ne creano di nuovi/)).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Elimina Vecchie carte' })).toBeTruthy()
      cleanup()
    }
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
