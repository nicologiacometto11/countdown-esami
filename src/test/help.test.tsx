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
  it('parla di tutte le funzioni', () => {
    render(<Help />)
    const text = guide()!.textContent!
    for (const word of [
      'PIN', 'Aggiungi un esame', 'Esame già dato', 'Scritto', 'Idoneità', 'Parziale / esonero', 'Modifica', 'Elimina', 'Superato', 'Ripristina',
      'Com’è andata?', 'Non passato', 'Spostato', 'Rifiuto il voto', 'Annulla l’ultimo tentativo', 'consolare', 'Passati',
      'Libretto', 'Dalle', 'Segna ieri', '18 ore', 'lunedì', 'media', 'Scommetti', 'Notizie', 'calendario', 'Annulla',
      'schermata Home', 'colore e la faccina', 'di nuovo', 'senza rete', 'Aggiorna', 'voti compresi', 'vinto la settimana scorsa', 'Inizia a studiare', 'Segna a mano', 'Oggi, Esami e Classifica', 'Studia con l’AI', 'Flashcard', 'Mappa',
    ]) {
      expect(text, word).toContain(word)
    }
  })
})
