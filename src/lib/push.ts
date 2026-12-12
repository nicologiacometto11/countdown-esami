// Iscrizione di questo telefono alle notifiche. Le spedisce supabase/functions/notifiche.
import type { Store } from './store'

// La chiave privata che le fa coppia sta solo nei Secrets di Supabase
const VAPID_PUBLIC = 'BARBPsiCr5I7htfCCOzMM9tvB1EZRVyyvAEbC18hkgud3wbYP4U-ADIY5c7ko_tUEzwq7FjlH0LRtvgWLpHJvvM'

/** install = su iPhone serve prima mettere l'app sulla schermata Home */
export type PushState = 'install' | 'unsupported' | 'denied' | 'off' | 'on'

export interface Push {
  ready(): Promise<boolean>
  /** Se è accesa, la riassegna a questo profilo */
  state(memberId: string): Promise<PushState>
  enable(memberId: string): Promise<void>
  disable(): Promise<void>
  test(): Promise<void>
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis

const keyBytes = () =>
  Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const manager = async () => (await navigator.serviceWorker.ready).pushManager
const current = async () => (await manager()).getSubscription()

export function createPush(store: Store): Push {
  return {
    ready: () => store.pushReady(),
    async state(memberId) {
      if (!supported()) return /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'unsupported'
      if (Notification.permission === 'denied') return 'denied'
      const sub = await current()
      if (!sub || Notification.permission !== 'granted') return 'off'
      await store.savePush(memberId, sub.toJSON())
      return 'on'
    },
    async enable(memberId) {
      // la domanda va fatta subito: iOS la accetta solo dentro il tocco
      if ((await Notification.requestPermission()) !== 'granted') return
      const sub = await (await manager()).subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() })
      await store.savePush(memberId, sub.toJSON())
    },
    async disable() {
      const sub = await current()
      if (!sub) return
      await store.deletePush(sub.endpoint)
      await sub.unsubscribe()
    },
    async test() {
      const sub = await current()
      if (!sub) throw new Error('non iscritto')
      await store.testPush(sub.endpoint)
    },
  }
}
