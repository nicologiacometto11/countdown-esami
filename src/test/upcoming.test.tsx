// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Home } from '../components/Home'
import { addDays, toDay } from '../lib/dates'

afterEach(cleanup)

it('in "In arrivo" sotto la faccina c’è il nome', () => {
  const me = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }
  const bea = { id: 'm2', name: 'Bea', emoji: '🐼', color: '#00f' }
  const exam = { id: 'e', member_id: 'm2', title: 'Fisica', date: addDays(toDay(), 5), notes: null, done: false, cfu: 6, grade: null }
  const { container } = render(
    <Home me={me} exams={[exam]} members={new Map([[me.id, me], [bea.id, bea]])} stats={[]} materials={() => 0}
      onExams={() => {}} onBoard={() => {}} alerts={null} progress={null} study={null} />,
  )
  expect(container.querySelector('.upcoming .soon-who')!.textContent).toBe('🐼Bea')
})
