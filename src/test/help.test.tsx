// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Help } from '../components/Help'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const guide = () => screen.queryByRole('dialog', { name: 'Come funziona' })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('guida', () => {
  it('si apre da sola la prima volta, poi solo col punto interrogativo', () => {
    const first = render(<Help />)
    expect(guide()).toBeTruthy()
    click(/Ho capito/)
    expect(guide()).toBeNull()
    first.unmount()

    render(<Help />)
    expect(guide()).toBeNull()
    click('Come funziona')
    expect(guide()).toBeTruthy()
    click('Chiudi')
    expect(guide()).toBeNull()
  })
  it('non ricompare nemmeno se si esce senza chiuderla', () => {
    render(<Help />).unmount()
    render(<Help />)
    expect(guide()).toBeNull()
  })
  it('comincia dalle novità, compresa quella del banner', () => {
    render(<Help />)
    const [first] = guide()!.querySelectorAll('h4')
    expect(first.textContent).toBe('✨ Novità')
    for (const word of ['Parziale / esonero', 'Idoneità', 'Libretto', 'Passati', 'senza rete', 'lunedì', 'tastiera']) {
      expect(first.parentElement!.textContent, word).toContain(word)
    }
  })
  it('parla di tutte le funzioni', () => {
    render(<Help />)
    const text = guide()!.textContent!
    for (const word of [
      'PIN', 'Aggiungi un esame', 'Esame già dato', 'Scritto', 'Idoneità', 'Parziale / esonero', 'Modifica', 'Elimina', 'Superato', 'Ripristina',
      'Com’è andata?', 'Non passato', 'Spostato', 'Rifiuto il voto', 'Annulla l’ultimo tentativo', 'consolare', 'Passati',
      'Libretto', 'Dalle', 'Segna ieri', '18 ore', 'lunedì', 'media', 'Scommetti', 'Notizie', 'calendario', 'Annulla',
      'schermata Home', 'senza rete', 'Aggiorna', 'voti compresi',
    ]) {
      expect(text, word).toContain(word)
    }
  })
})
