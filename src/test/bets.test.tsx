// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { createClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExamList } from '../components/ExamList'
import { betPoints } from '../lib/bets'
import { addDays, toDay } from '../lib/dates'
import { career } from '../lib/grades'
import { supabaseStore } from '../lib/store'
import type { Bet, Exam, Member } from '../lib/types'

afterEach(cleanup)

const members = new Map<string, Member>(
  [['me', 'Io'], ['g', 'Giulia'], ['m', 'Marco']].map(([id, name]) => [id, { id, name, emoji: '🦊', color: '#fff' }]),
)
const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e', member_id: 'g', title: 'Reti', date: toDay(), notes: null, done: false, cfu: 9, grade: null, attempts: [], ...over,
})
const bet = (member_id: string, grade: number, attempt = 0): Bet => ({ id: member_id + attempt, exam_id: 'e', member_id, attempt, grade })

function list(e: Exam, { meId = 'me', bets = [] as Bet[] } = {}) {
  const onResult = vi.fn()
  const onBet = vi.fn()
  const view = render(
    <ExamList hasGrades hasAttempts exams={[e]} members={members} meId={meId} showPast bets={bets} onBet={onBet}
      onResult={onResult} onEdit={() => {}} onDelete={() => {}} />,
  )
  return { onResult, onBet, view }
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('voto rifiutato', () => {
  it('tiene lo storico e rimette l’esame in lista con la nuova data', () => {
    const e = exam({ member_id: 'me' })
    const { onResult } = list(e)
    click('Superato')
    expect(screen.queryByRole('button', { name: 'Rifiuto il voto' })).toBeNull() // prima serve un voto
    type('Voto', '22')
    click('Rifiuto il voto')
    type('Quando lo ridai?', addDays(toDay(), 30))
    click('Salva')
    expect(onResult).toHaveBeenCalledWith(e, {
      done: false, grade: null, cfu: 9, date: addDays(toDay(), 30), attempts: [{ date: toDay(), grade: 22 }],
    })
  })
  it('mostra i tentativi e non li conta in media né in CFU', () => {
    const e = exam({ attempts: [{ date: '2026-09-10', grade: 22 }] })
    const { view } = list(e)
    expect(view.container.textContent).toContain('22 rifiutato')
    expect(career([e])).toEqual({ average: null, cfu: 0 })
  })
})

describe('scommesse', () => {
  it('gli amici scommettono prima del risultato', () => {
    const e = exam({ date: addDays(toDay(), 3) })
    const { onBet } = list(e)
    type('La tua scommessa', '27')
    expect(onBet).toHaveBeenCalledWith(e, 27)
  })
  it('non si scommette sul proprio esame', () => {
    list(exam({ member_id: 'me' }))
    expect(screen.queryByLabelText('La tua scommessa')).toBeNull()
  })
  it('non si scommette quando il risultato è già uscito o la data è passata', () => {
    list(exam({ done: true, grade: 28 }))
    expect(screen.queryByLabelText('La tua scommessa')).toBeNull()
    cleanup()
    list(exam({ date: addDays(toDay(), -1) }))
    expect(screen.queryByLabelText('La tua scommessa')).toBeNull()
  })
  it('i numeri degli altri restano segreti fino al risultato', () => {
    const { view } = list(exam(), { bets: [bet('m', 25)] })
    expect(view.container.textContent).toContain('1 scommessa')
    expect(view.container.textContent).not.toContain('Marco 25')
  })
  it('col voto si scoprono e si vede chi vince', () => {
    const { view } = list(exam({ done: true, grade: 28 }), { bets: [bet('m', 25), bet('me', 27)] })
    expect(view.container.textContent).toContain('Marco 25 · Io 27 → vince Io')
  })
  it('1 punto al più vicino (anche a pari merito), 3 a chi indovina', () => {
    const exams = [exam({ done: true, grade: 28, attempts: [{ date: '2026-09-10', grade: 22 }] })]
    const bets = [bet('me', 22, 0), bet('m', 30, 0), bet('me', 27, 1), bet('m', 29, 1)]
    expect(Object.fromEntries(betPoints(exams, bets))).toEqual({ me: 4, m: 1 })
  })
  it('una scommessa senza risultato non vale ancora niente', () => {
    expect(betPoints([exam()], [bet('me', 25)]).size).toBe(0)
  })
})

describe('database senza tentativi-scommesse.sql', () => {
  it('l’app carica lo stesso, senza tentativi né scommesse', async () => {
    const fetch = async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('bets')) return Response.json({ code: 'PGRST205', message: 'no table' }, { status: 404 })
      if (url.searchParams.get('select')?.includes('attempts')) {
        return Response.json({ code: '42703', message: 'no column' }, { status: 400 })
      }
      return Response.json([], { headers: { 'content-range': '*/0' } })
    }
    const data = await supabaseStore(createClient('http://fake.local', 'key', { global: { fetch } })).load()
    expect(data).toMatchObject({ hasGrades: true, hasAttempts: false, hasBets: false, bets: [] })
  })
})

describe('supabase/tentativi-scommesse.sql', () => {
  it('si può rieseguire e permette una sola scommessa a testa per tentativo', async () => {
    const db = new PGlite()
    await db.exec(`
      create role anon; create role authenticated; create publication supabase_realtime;
      grant usage on schema public to anon;
      create table members (id int primary key); create table exams (id int primary key);
      insert into members values (1); insert into exams values (1);
    `)
    const sql = readFileSync('supabase/tentativi-scommesse.sql', 'utf8')
    await db.exec(sql)
    await db.exec(sql)
    await db.exec('set role anon')
    await db.exec('insert into bets (exam_id, member_id, attempt, grade) values (1, 1, 0, 27)')
    await expect(db.exec('insert into bets (exam_id, member_id, attempt, grade) values (1, 1, 0, 28)')).rejects.toThrow()
    await expect(db.exec('insert into bets (exam_id, member_id, attempt, grade) values (1, 1, 1, 17)')).rejects.toThrow()
  })
})
