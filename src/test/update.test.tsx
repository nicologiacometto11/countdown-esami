// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UpdateNotice } from '../components/UpdateNotice'

const page = (file: string) => `<script type="module" crossorigin src="/countdown-esami/assets/${file}"></script>`
const serve = (file: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(page(file))))
const button = () => screen.queryByRole('button', { name: /Aggiorna/ })

beforeEach(() => {
  document.head.innerHTML = page('index-VECCHIA.js')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
})

describe('avviso nuova versione', () => {
  it('compare se online c’è una versione diversa', async () => {
    serve('index-NUOVA.js')
    render(<UpdateNotice />)
    await vi.waitFor(() => expect(button()).toBeTruthy())
  })
  it('dice cosa c’è di nuovo', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new Response(url.endsWith('novita.txt') ? '🔮 Ora puoi scommettere sui voti\n' : page('index-NUOVA.js'))))
    render(<UpdateNotice />)
    expect(await screen.findByText(/Ora puoi scommettere sui voti/)).toBeTruthy()
  })
  it('non compare se è la stessa', async () => {
    serve('index-VECCHIA.js')
    render(<UpdateNotice />)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(button()).toBeNull()
  })
  it('ricontrolla quando si torna nell’app', async () => {
    serve('index-VECCHIA.js')
    render(<UpdateNotice />)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    serve('index-NUOVA.js')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(button()).toBeTruthy())
  })
  it('senza rete non succede niente', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    render(<UpdateNotice />)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(button()).toBeNull()
  })
})
