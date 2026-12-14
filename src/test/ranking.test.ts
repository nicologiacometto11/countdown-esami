import { describe, expect, it } from 'vitest'
import { undoLastAttempt } from '../lib/exams'
import { byRank } from '../lib/ranking'

const s = (name: string, streak: number, weekMinutes: number) => ({ member: { id: name, name, emoji: '', color: '' }, streak, weekMinutes })

describe('ordine della classifica', () => {
  it('serie, poi minuti della settimana, poi nome', () => {
    const sorted = [s('Nicolò', 3, 60), s('Ludo', 3, 60), s('Anna', 1, 900), s('Zeno', 3, 90)].sort(byRank)
    expect(sorted.map((x) => x.member.name)).toEqual(['Zeno', 'Ludo', 'Nicolò', 'Anna'])
  })
})

describe('annulla l’ultimo tentativo', () => {
  it('senza tentativi non va in errore e non cambia niente', () => {
    const e = { id: 'e', member_id: 'm', title: 'x', date: '2026-01-10', notes: null, done: true, cfu: 6, grade: 27 }
    expect(undoLastAttempt(e)).toEqual({ attempts: [], date: '2026-01-10', done: true, grade: 27 })
  })
})
