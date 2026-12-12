// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Notifications } from '../components/Notifications'
import { createPush, type Push, type PushState } from '../lib/push'
import { store, type Store } from '../lib/store'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const fake = (state: PushState, over: Partial<Push> = {}): Push => ({
  ready: async () => true,
  state: async () => state,
  enable: vi.fn(async () => {}),
  disable: vi.fn(async () => {}),
  test: vi.fn(async () => {}),
  ...over,
})
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('riquadro delle notifiche', () => {
  it('spente: si attivano con un tocco e poi si possono provare e spegnere', async () => {
    let state: PushState = 'off'
    const push = fake('off', { state: async () => state })
    vi.mocked(push.enable).mockImplementation(async () => void (state = 'on'))
    render(<Notifications memberId="m" push={push} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva' }))
    expect(push.enable).toHaveBeenCalledWith('m')
    await screen.findByText(/Notifiche attive/)
    click('Mandami una prova')
    await screen.findByText(/Mandata/)
    vi.mocked(push.disable).mockImplementation(async () => void (state = 'off'))
    click('Spegni')
    await screen.findByRole('button', { name: 'Attiva' })
  })
  it('"Mandata!" scompare dopo 10 secondi', async () => {
    vi.useFakeTimers()
    try {
      render(<Notifications memberId="m" push={fake('on')} />)
      await act(async () => {})
      await act(async () => click('Mandami una prova'))
      expect(screen.queryByText(/Mandata/)).toBeTruthy()
      act(() => void vi.advanceTimersByTime(9_900))
      expect(screen.queryByText(/Mandata/)).toBeTruthy()
      act(() => void vi.advanceTimersByTime(200))
      expect(screen.queryByText(/Mandata/)).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
  it('se qualcosa non riesce lo dice', async () => {
    render(<Notifications memberId="m" push={fake('on', { test: async () => Promise.reject(new Error('x')) })} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Mandami una prova' }))
    await screen.findByText(/Non è andata/)
  })
  it('spiega cosa fare su iPhone dal browser, e se sono bloccate', async () => {
    render(<Notifications memberId="m" push={fake('install')} />)
    await screen.findByText(/schermata Home/)
    cleanup()
    render(<Notifications memberId="m" push={fake('denied')} />)
    await screen.findByText(/bloccate/)
  })
  it('non compare finché il database non è pronto', async () => {
    const ready = vi.fn(async () => false)
    const { container } = render(<Notifications memberId="m" push={fake('off', { ready })} />)
    await vi.waitFor(() => expect(ready).toHaveBeenCalled())
    await Promise.resolve()
    expect(container.textContent).toBe('')
  })
})

describe('iscrizione del telefono', () => {
  const phone = (permission: NotificationPermission, subscribed: boolean) => {
    const json = { endpoint: 'https://push/1', keys: { p256dh: 'k', auth: 'a' } }
    const sub = { endpoint: json.endpoint, toJSON: () => json, unsubscribe: vi.fn(async () => true) }
    const pushManager = { getSubscription: vi.fn(async () => (subscribed ? sub : null)), subscribe: vi.fn(async () => sub) }
    vi.stubGlobal('PushManager', class {})
    vi.stubGlobal('Notification', { permission, requestPermission: vi.fn(async () => 'granted') })
    vi.stubGlobal('navigator', { userAgent: 'iPhone', serviceWorker: { ready: Promise.resolve({ pushManager }) } })
    const db = { savePush: vi.fn(), deletePush: vi.fn(), testPush: vi.fn(), pushReady: async () => true } as unknown as Store
    return { db, sub, json, pushManager, push: createPush(db) }
  }

  it('attivando salva l’iscrizione per chi è entrato', async () => {
    const { push, db, json, pushManager } = phone('default', false)
    await push.enable('m')
    expect(pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    expect(db.savePush).toHaveBeenCalledWith('m', json)
  })
  it('se il telefono passa a un altro profilo, le notifiche lo seguono', async () => {
    const { push, db, json } = phone('granted', true)
    expect(await push.state('altro')).toBe('on')
    expect(db.savePush).toHaveBeenCalledWith('altro', json)
  })
  it('spegnendo toglie tutto', async () => {
    const { push, db, sub } = phone('granted', true)
    await push.disable()
    expect(db.deletePush).toHaveBeenCalledWith('https://push/1')
    expect(sub.unsubscribe).toHaveBeenCalled()
  })
  it('in Safari, senza app sulla Home, chiede di aggiungerla', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone)' })
    expect(await createPush(store).state('m')).toBe('install')
  })
  it('in demo le notifiche non ci sono', async () => {
    expect(await store.pushReady()).toBe(false)
  })
})

describe('service worker', () => {
  const load = (open: { url: string; focus: () => void }[] = []) => {
    const on: Record<string, (e: unknown) => void> = {}
    const self = {
      location: 'https://x/app/sw.js',
      addEventListener: (type: string, fn: (e: unknown) => void) => (on[type] = fn),
      registration: { showNotification: vi.fn(async () => {}) },
      clients: { matchAll: async () => open, openWindow: vi.fn() },
    }
    new Function('self', readFileSync('public/sw.js', 'utf8'))(self)
    const emit = async (type: string, event: object) => {
      let done: Promise<unknown> = Promise.resolve()
      on[type]({ ...event, waitUntil: (p: Promise<unknown>) => (done = p) })
      await done
    }
    return { self, emit }
  }

  it('il messaggio fa da titolo: iPhone aggiunge già il nome dell’app', async () => {
    const { self, emit } = load()
    await emit('push', { data: { json: () => ({ title: 'Countdown Esami', body: 'Domani hai Fisica', tag: 't' }) } })
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      'Domani hai Fisica',
      expect.not.objectContaining({ body: expect.anything() }),
    )
    expect(self.registration.showNotification).toHaveBeenCalledWith('Domani hai Fisica', expect.objectContaining({ tag: 't' }))
  })
  it('al tocco apre l’app, o torna a quella già aperta', async () => {
    const close = vi.fn()
    const closed = load()
    await closed.emit('notificationclick', { notification: { close } })
    expect(closed.self.clients.openWindow).toHaveBeenCalledWith('https://x/app/')
    const focus = vi.fn()
    const open = load([{ url: 'https://x/app/', focus }])
    await open.emit('notificationclick', { notification: { close } })
    expect(focus).toHaveBeenCalled()
    expect(open.self.clients.openWindow).not.toHaveBeenCalled()
  })
})
