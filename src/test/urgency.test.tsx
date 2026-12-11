// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ExamList } from '../components/ExamList'
import { addDays, toDay, urgency } from '../lib/dates'
import type { Exam } from '../lib/types'

afterEach(cleanup)

describe('colore in base all’urgenza', () => {
  it.each([
    [60, 'calm'], [30, 'calm'], [14, 'calm'],
    [13, 'soon'], [7, 'soon'],
    [6, 'close'], [4, 'close'],
    [3, 'hot'], [1, 'hot'], [0, 'hot'],
    [-1, 'past'],
  ])('a %i giorni è "%s"', (days, expected) => {
    expect(urgency(days)).toBe(expected)
  })
})

describe('di chi è l’esame', () => {
  it('la card ha il colore della persona e la sua faccina in un cerchietto', () => {
    const exam: Exam = { id: 'e', member_id: 'g', title: 'Reti', date: addDays(toDay(), 5), notes: null, done: false, cfu: 9, grade: null }
    const members = new Map([['g', { id: 'g', name: 'Giorgia', emoji: '🐼', color: '#ff7c9c' }]])
    const { container } = render(
      <ExamList hasGrades exams={[exam]} members={members} meId="me" showPast={false} onResult={() => {}} onEdit={() => {}} onDelete={() => {}} />,
    )
    const card = container.querySelector<HTMLElement>('.exam')!
    expect(card.style.getPropertyValue('--c')).toBe('#ff7c9c')
    expect(card.classList.contains('close')).toBe(true)
    expect(card.querySelector('.avatar-badge')!.textContent).toBe('🐼')
    expect(card.querySelector('.who')!.textContent).toBe('Giorgia')
  })
})
