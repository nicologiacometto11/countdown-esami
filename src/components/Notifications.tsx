import { useEffect, useState } from 'react'
import type { Push, PushState } from '../lib/push'

interface Props {
  memberId: string
  push: Push
}

/** Accende e spegne le notifiche di questo telefono. */
export function Notifications({ memberId, push }: Props) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  // La conferma se ne va da sola; gli errori restano
  useEffect(() => {
    if (!note.startsWith('Mandata')) return
    const timer = setTimeout(() => setNote(''), 10_000)
    return () => clearTimeout(timer)
  }, [note])

  useEffect(() => {
    let alive = true
    push
      .ready()
      .then(async (ready) => {
        if (!ready) return
        const found = await push.state(memberId)
        if (alive) setState(found)
      })
      // senza rete non si sa: il riquadro non compare
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [push, memberId])

  const act = async (action: () => Promise<void>, done = '') => {
    setBusy(true)
    setNote('')
    try {
      await action()
      setState(await push.state(memberId))
      setNote(done)
    } catch {
      setNote('Non è andata: controlla la connessione e riprova')
    } finally {
      setBusy(false)
    }
  }

  if (!state || state === 'unsupported') return null

  return (
    <section className="card notify">
      {state === 'on' && (
        <>
          <b>🔔 Notifiche attive</b>
          <div className="chips">
            <button className="chip" disabled={busy} onClick={() => act(push.test, 'Mandata! Arriva tra pochi secondi')}>
              Mandami una prova
            </button>
            <button className="chip ghost" disabled={busy} onClick={() => act(push.disable)}>
              Spegni
            </button>
          </div>
        </>
      )}
      {state === 'off' && (
        <>
          <b>🔔 Ricevi le notifiche</b>
          <span className="muted small">Esami di domani, serie a rischio e quando un amico ne passa uno.</span>
          <button className="primary full" disabled={busy} onClick={() => act(() => push.enable(memberId))}>
            Attiva
          </button>
        </>
      )}
      {state === 'install' && (
        <span className="small">🔔 Per le notifiche metti l’app sulla schermata Home: in Safari Condividi → “Aggiungi alla schermata Home”.</span>
      )}
      {state === 'denied' && (
        <span className="small">🔕 Le notifiche sono bloccate: riattivale in Impostazioni → Notifiche → Esami.</span>
      )}
      {note && <span className="small" role="status">{note}</span>}
    </section>
  )
}
