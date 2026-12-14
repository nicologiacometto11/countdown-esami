import { describe, expect, it } from 'vitest'
import { plan, type Input } from '../../supabase/functions/notifiche/logic'

// 12 dicembre 2026: in Italia UTC+1
const at = (time: string) => new Date(`2026-12-12T${time}:00+01:00`)
const members = [{ id: 'n', name: 'Nicolò' }, { id: 'g', name: 'Giulia' }, { id: 'm', name: 'Marco' }]
const exam = (over: Partial<Input['exams'][number]> = {}) => ({
  id: 'e', member_id: 'n', title: 'Fisica', date: '2026-12-13', done: false, attempts: [], passed_at: null, ...over,
})
const input = (over: Partial<Input> = {}): Input => ({ members, exams: [], logs: [], ...over })
const texts = (time: string, data: Partial<Input>) => plan(at(time), input(data)).map((n) => [n.to, n.body])

describe('vigilia, alle 18', () => {
  it('a chi ha l’esame alle 18, agli altri alle 18:30', () => {
    expect(texts('17:59', { exams: [exam()] })).toEqual([])
    expect(texts('18:00', { exams: [exam()] })).toEqual([[['n'], 'Domani hai Fisica']])
    expect(texts('18:29', { exams: [exam()] })).toEqual([[['n'], 'Domani hai Fisica']])
    expect(texts('18:30', { exams: [exam()] })).toEqual([
      [['n'], 'Domani hai Fisica'],
      [['g', 'm'], 'Nicolò domani ha Fisica'],
    ])
    // passate le 19 si recupera tutto, anche ai minuti "bassi"
    expect(texts('19:05', { exams: [exam()] })).toHaveLength(2)
  })
  it('non per esami dati, di altri giorni o con la data da decidere', () => {
    const exams = [
      exam({ done: true }),
      exam({ id: 'f', date: '2026-12-14' }),
      exam({ id: 'u', attempts: [{ date: '2026-12-13' }] }),
    ]
    expect(texts('19:00', { exams })).toEqual([])
  })
  it('conta l’ora italiana anche d’estate', () => {
    const summer = input({ exams: [exam({ date: '2027-07-02' })] })
    expect(plan(new Date('2027-07-01T15:59:00Z'), summer)).toEqual([])
    expect(plan(new Date('2027-07-01T16:00:00Z'), summer)).toHaveLength(1)
    expect(plan(new Date('2027-07-01T16:30:00Z'), summer)).toHaveLength(2)
  })
})

describe('com’è andata, alle 21 del giorno dopo', () => {
  const yesterday = exam({ date: '2026-12-11' })
  it('solo a chi l’ha dato, col nome dell’esame', () => {
    expect(texts('20:59', { exams: [yesterday] })).toEqual([])
    expect(texts('21:00', { exams: [yesterday] })).toEqual([[['n'], 'Com’è andata Fisica?']])
  })
  it('non se ha già segnato l’esito o spostato l’esame', () => {
    const exams = [
      exam({ date: '2026-12-11', done: true }),
      exam({ id: 'no', date: '2026-12-11', attempts: [{ date: '2026-12-11' }] }),
      exam({ id: 'spostato', date: '2027-01-20' }),
    ]
    expect(texts('22:00', { exams })).toEqual([])
  })
})

describe('superato', () => {
  const passed = (time: string) => exam({ date: '2026-12-10', done: true, passed_at: at(time).toISOString() })
  it('agli altri, dopo due minuti, senza voto', () => {
    expect(texts('10:01', { exams: [passed('10:00')] })).toEqual([])
    expect(texts('10:02', { exams: [passed('10:00')] })).toEqual([[['g', 'm'], 'Nicolò ha superato Fisica 🎉']])
  })
  it('non arretrati di un giorno, né esami inseriti già dati', () => {
    const old = exam({ done: true, passed_at: new Date(at('10:00').getTime() - 25 * 3600_000).toISOString() })
    expect(texts('10:00', { exams: [old, exam({ id: 'x', done: true })] })).toEqual([])
  })
})

describe('serie a rischio, alle 20', () => {
  const logs = [
    { member_id: 'n', day: '2026-12-11', minutes: 60 },
    { member_id: 'g', day: '2026-12-11', minutes: 60 },
    { member_id: 'g', day: '2026-12-12', minutes: 30 },
    { member_id: 'm', day: '2026-12-10', minutes: 60 },
  ]
  it('solo a chi ha studiato ieri e oggi ancora no', () => {
    expect(texts('19:59', { logs })).toEqual([])
    expect(texts('20:00', { logs })).toEqual([[['n'], 'Studia oggi per non perdere la serie 🔥']])
  })
})

it('ogni avviso ha una chiave stabile, per non ripeterlo', () => {
  const data = input({ exams: [exam()] })
  expect(plan(at('18:30'), data).map((n) => n.key)).toEqual(plan(at('23:55'), data).map((n) => n.key))
  // se l'esame viene spostato è un avviso nuovo
  const moved = input({ exams: [exam({ date: '2026-12-14' })] })
  expect(plan(new Date('2026-12-13T18:00:00+01:00'), moved)[0].key).not.toBe(plan(at('18:00'), data)[0].key)
})

describe('riassunto della domenica, alle 19', () => {
  // il 13 dicembre 2026 è domenica
  const sunday = (time: string) => new Date(`2026-12-13T${time}:00+01:00`)
  const log = (member_id: string, day: string, minutes: number) => ({ member_id, day, minutes })
  const logs = [
    log('n', '2026-12-11', 300), log('n', '2026-12-12', 210), log('n', '2026-12-13', 30), // 9h, 3 di fila
    log('g', '2026-12-07', 60), log('g', '2026-12-09', 45), log('g', '2026-12-10', 30), log('g', '2026-12-11', 30), log('g', '2026-12-12', 30), log('g', '2026-12-13', 30), // 5 di fila
    log('m', '2026-12-06', 600), // la settimana prima
  ]
  const recap = (date: Date) => plan(date, input({ logs })).filter((n) => n.key.startsWith('settimana:'))

  it('ore, serie e posto nel gruppo, come in Classifica; niente a chi non ha studiato', () => {
    expect(recap(sunday('18:59'))).toEqual([])
    expect(recap(sunday('19:00')).map((n) => [n.to, n.body])).toEqual([
      [['g'], 'Questa settimana: 3h 45m di studio, 5 giorni di fila, sei 1° nel gruppo'],
      [['n'], 'Questa settimana: 9h di studio, 3 giorni di fila, sei 2° nel gruppo'],
    ])
  })
  it('solo la domenica, una volta a settimana', () => {
    expect(recap(at('19:00'))).toEqual([])
    expect(recap(sunday('21:00')).map((n) => n.key)).toContain('settimana:n:2026-12-07')
  })
  it('senza serie non la nomina', () => {
    const [n] = plan(sunday('19:00'), input({ logs: [log('n', '2026-12-08', 45)] })).filter((x) => x.key.startsWith('settimana:'))
    expect(n.body).toBe('Questa settimana: 45 min di studio, sei 1° nel gruppo')
  })
})

describe('una settimana prima, alle 18', () => {
  const week = exam({ date: '2026-12-19', title: 'Reti' })
  it('solo a chi ha l’esame', () => {
    expect(texts('17:59', { exams: [week] })).toEqual([])
    expect(texts('18:00', { exams: [week] })).toEqual([[['n'], 'Tra una settimana hai Reti']])
    expect(texts('19:00', { exams: [week] })).toHaveLength(1)
  })
  it('non a 6 o 8 giorni, né per esami già dati o con la data da decidere', () => {
    const exams = [
      exam({ date: '2026-12-18' }),
      exam({ id: 'b', date: '2026-12-20' }),
      exam({ id: 'c', date: '2026-12-19', done: true }),
      exam({ id: 'd', date: '2026-12-19', attempts: [{ date: '2026-12-19' }] }),
    ]
    expect(texts('19:00', { exams })).toEqual([])
  })
})
