// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { readSnapshot, saveSnapshot } from '../lib/offline'
import { store } from '../lib/store'
import type { Snapshot } from '../lib/types'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

const snapshot: Snapshot = {
  members: [{ id: 'm1', name: 'Anna', emoji: '🦊', color: '#f00' }],
  exams: [{ id: 'e1', member_id: 'm1', title: 'Latino', date: '2099-01-10', notes: null, done: false, cfu: 9, grade: null }],
  logs: [],
  hasGrades: true,
}

describe('senza rete', () => {
  it('mostra gli ultimi dati salvati e lo dice', async () => {
    saveSnapshot(snapshot)
    localStorage.setItem('countdown-esami:me', 'm1')
    vi.spyOn(store, 'load').mockRejectedValue(new TypeError('Failed to fetch'))
    vi.spyOn(store, 'hasPin').mockRejectedValue(new TypeError('Failed to fetch'))
    render(<App />)
    expect(await screen.findByText(/Sei offline/)).toBeTruthy()
    expect(screen.getAllByText('Latino').length).toBeGreaterThan(0)
    expect(screen.queryByText(/Failed to fetch/)).toBeNull()
  })
  it('ogni caricamento riuscito aggiorna la copia', async () => {
    vi.spyOn(store, 'load').mockResolvedValue(snapshot)
    render(<App />)
    await vi.waitFor(() => expect(readSnapshot()).toEqual(snapshot))
  })
  it('una copia rovinata viene ignorata', () => {
    localStorage.setItem('countdown-esami:snapshot', '{"exams":')
    expect(readSnapshot()).toBeNull()
  })
})

/* ---------- service worker, con rete e cache finte ---------- */

const SCOPE = 'https://x.github.io/countdown-esami/'
const html = (js: string) => `<script type="module" src="/countdown-esami/assets/${js}"></script>`

function worker() {
  const files = new Map<string, string>([[SCOPE, html('index-1.js')], [`${SCOPE}assets/index-1.js`, 'uno']])
  let online = true
  const net = async (input: string | { url: string }) => {
    const url = typeof input === 'string' ? input : input.url
    if (!online) throw new TypeError('offline')
    return new Response(files.get(url) ?? 'x')
  }
  const saved = new Map<string, Response>()
  const key = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, SCOPE).href
  const cache = {
    match: async (r: string) => saved.get(key(r))?.clone(),
    put: async (r: string, res: Response) => void saved.set(key(r), res),
    add: async (r: string) => void saved.set(key(r), await net(key(r))),
    addAll: async (all: string[]) => void (await Promise.all(all.map((r) => cache.add(r)))),
    keys: async () => [...saved.keys()].map((url) => ({ url })),
    delete: async (r: { url: string }) => saved.delete(r.url),
  }
  const caches = { open: async () => cache, keys: async () => [], delete: async () => true }
  const on: Record<string, (e: any) => void> = {}
  const self = {
    location: new URL(`${SCOPE}sw.js`),
    addEventListener: (name: string, fn: (e: any) => void) => (on[name] = fn),
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  }
  new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, caches, net)

  const waits: Promise<unknown>[] = []
  const settle = () => Promise.all(waits)
  return {
    files,
    saved,
    settle,
    offline: () => (online = false),
    install: async () => {
      on.install({ waitUntil: (p: Promise<unknown>) => waits.push(p) })
      await settle()
    },
    get: async (url: string, mode = 'cors') => {
      let answer: Promise<Response> | undefined
      on.fetch({
        request: { url, mode, method: 'GET' },
        respondWith: (p: Promise<Response>) => (answer = p),
        waitUntil: (p: Promise<unknown>) => waits.push(p),
      })
      if (!answer) return null
      const res = await answer
      await settle()
      return res.text()
    },
  }
}

describe('service worker', () => {
  it('dopo l’installazione l’app si apre senza rete', async () => {
    const sw = worker()
    await sw.install()
    sw.offline()
    expect(await sw.get(SCOPE, 'navigate')).toContain('index-1.js')
    expect(await sw.get(`${SCOPE}assets/index-1.js`)).toBe('uno')
    expect(await sw.get(`${SCOPE}?da=home`, 'navigate')).toContain('index-1.js')
  })
  it('con la rete prende la versione nuova e butta i file vecchi', async () => {
    const sw = worker()
    await sw.install()
    sw.files.set(SCOPE, html('index-2.js'))
    sw.files.set(`${SCOPE}assets/index-2.js`, 'due')
    expect(await sw.get(SCOPE, 'navigate')).toContain('index-2.js')
    sw.offline()
    expect(await sw.get(SCOPE, 'navigate')).toContain('index-2.js')
    expect(await sw.get(`${SCOPE}assets/index-2.js`)).toBe('due')
    expect(sw.saved.has(`${SCOPE}assets/index-1.js`)).toBe(false)
  })
  it('non tocca il controllo aggiornamenti, le novità e il database', async () => {
    const sw = worker()
    await sw.install()
    expect(await sw.get(SCOPE)).toBeNull()
    expect(await sw.get(`${SCOPE}novita.txt`)).toBeNull()
    expect(await sw.get('https://abc.supabase.co/rest/v1/exams')).toBeNull()
  })
})
