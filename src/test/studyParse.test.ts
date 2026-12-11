import { describe, expect, it } from 'vitest'
import { parseAnswer } from '../lib/studyParse'
import { buildPrompt } from '../lib/studyPrompt'
import { examKey } from '../lib/studySets'

const q = (over: Record<string, unknown> = {}) => ({
  domanda: 'Cos’è una chiave primaria?',
  opzioni: ['A', 'B', 'C', 'D'],
  giusta: 1,
  spiegazione: 'Identifica la riga.',
  ...over,
})
const ok = (kind: 'quiz' | 'flashcards' | 'map', text: string) => {
  const r = parseAnswer(kind, text)
  if (!r.ok) throw new Error(r.error)
  return r
}
const json = JSON.stringify([q(), q({ domanda: 'Seconda?' })], null, 2)

describe('lettura della risposta', () => {
  it('JSON pulito', () => {
    const r = ok('quiz', json)
    expect(r.content).toHaveLength(2)
    expect(r.notice).toBeNull()
  })
  it('dentro un blocco ```json', () => {
    expect(ok('quiz', '```json\n' + json + '\n```').content).toHaveLength(2)
  })
  it('con testo prima e dopo, anche con parentesi quadre nel testo', () => {
    const text = `Ecco il quiz [come richiesto] dal capitolo [1]:\n\n\`\`\`\n${json}\n\`\`\`\nBuono studio {davvero}!`
    expect(ok('quiz', text).content).toHaveLength(2)
  })
  it('parentesi e ``` dentro le domande non confondono', () => {
    const tricky = q({ domanda: 'Cosa stampa ```print([1, {2}])``` ? ]}"', opzioni: ['[1, {2}]', '}', '[', '"'] })
    const r = ok('quiz', 'Risposta: ' + JSON.stringify([tricky]) + ' fine')
    expect(r.content).toEqual([tricky])
  })
  it('perdona virgole in più, a capo dentro le frasi e barre rovesciate', () => {
    const text = '[{"fronte": "riga uno\nriga due", "retro": "x \\( y",},]'
    expect(ok('flashcards', text).content).toEqual([{ fronte: 'riga uno\nriga due', retro: 'x \\( y' }])
  })
  it('accetta le virgolette curve e l’elenco dentro un oggetto', () => {
    expect(ok('flashcards', '[{“fronte”: “a”, “retro”: “b”}]').content).toHaveLength(1)
    expect(ok('quiz', JSON.stringify({ domande: [q()] })).content).toHaveLength(1)
  })
  it.each([
    ['vuota', ''],
    ['senza JSON', 'Mi dispiace, non riesco ad aprire il PDF.'],
    ['copiata a metà', json.slice(0, json.length - 40)],
    ['di un altro tipo', '[{"fronte": "a", "retro": "b"}]'],
  ])('risposta %s: errore chiaro', (_, text) => {
    expect(parseAnswer('quiz', text)).toEqual({
      ok: false,
      error: 'Non riesco a leggere la risposta: assicurati di aver copiato tutto il blocco JSON',
    })
  })
})

describe('validazione', () => {
  it('scarta le domande incomplete o con "giusta" fuori range, e lo dice', () => {
    const bad = [q({ giusta: 4 }), q({ opzioni: ['A', 'B'] }), q({ spiegazione: undefined })]
    const r = ok('quiz', JSON.stringify([q(), ...bad]))
    expect(r.content).toHaveLength(1)
    expect(r.notice).toBe('3 domande scartate perché incomplete')
  })
  it('al singolare', () => {
    expect(ok('flashcards', '[{"fronte":"a","retro":"b"},{"fronte":"c"}]').notice).toBe('1 carta scartata perché incompleta')
  })
  it('"giusta" scritta come testo va bene', () => {
    expect(ok('quiz', JSON.stringify([q({ giusta: '2' })])).content).toMatchObject([{ giusta: 2 }])
  })
  it('se sono tutte sbagliate è un errore', () => {
    expect(parseAnswer('quiz', JSON.stringify([q({ giusta: 9 })])).ok).toBe(false)
  })
  it('al massimo 50 voci e testi non infiniti', () => {
    const many = Array.from({ length: 70 }, () => ({ fronte: 'f'.repeat(5000), retro: 'r' }))
    const r = ok('flashcards', JSON.stringify(many))
    expect(r.content).toHaveLength(50)
    expect((r.content as { fronte: string }[])[0].fronte.length).toBeLessThanOrEqual(300)
    expect(r.notice).toBe('Tenute solo le prime 50')
  })
  it('mappa: titolo e albero, senza i nodi vuoti', () => {
    const map = { titolo: 'Basi di dati', nodi: [{ testo: 'Modello ER', figli: [{ testo: 'Entità' }, { figli: [] }] }] }
    const r = ok('map', 'Ecco:\n' + JSON.stringify(map))
    expect(r.content).toEqual({
      titolo: 'Basi di dati',
      nodi: [{ testo: 'Modello ER', figli: [{ testo: 'Entità', figli: [] }] }],
    })
    expect(r.notice).toBe('1 voce scartata perché incompleta')
  })
  it('mappa: al massimo 50 nodi in tutto', () => {
    const map = { titolo: 't', nodi: Array.from({ length: 10 }, (_, i) => ({ testo: `n${i}`, figli: Array.from({ length: 10 }, () => ({ testo: 'x' })) })) }
    const count = (nodes: { figli: any[] }[]): number => nodes.reduce((s, n) => s + 1 + count(n.figli), 0)
    expect(count((ok('map', JSON.stringify(map)).content as { nodi: any[] }).nodi)).toBe(50)
  })
})

describe('prompt', () => {
  it.each(['quiz', 'flashcards', 'map'] as const)('%s: nome dell’esame, argomento e solo JSON', (kind) => {
    const text = buildPrompt({ kind, count: 25, exam: 'Basi di dati', topic: 'normalizzazione' })
    for (const part of ['Basi di dati', 'normalizzazione', 'SOLO', 'JSON', 'livello universitario', 'materiale', 'allego']) {
      expect(text).toContain(part)
    }
    if (kind !== 'map') expect(text).toContain('25')
  })
})

describe('stesso esame', () => {
  it('non contano maiuscole e spazi', () => {
    expect(examKey('Basi di  Dati ')).toBe(examKey('basididati'))
    expect(examKey('Basi di dati')).not.toBe(examKey('Basi di dati 2'))
  })
})
