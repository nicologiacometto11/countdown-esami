import { useCallback, useEffect, useState } from 'react'
import type { Push, PushState } from '../lib/push'
import { useScrollLock } from '../lib/useScrollLock'

interface Props {
  memberId: string
  push: Push
}

/** dopo quanto, tornando nell'app, conta come averla riaperta */
const REOPEN = 30 * 60_000

/** La campanella in alto: accende e spegne le notifiche di questo telefono. */
export function Notifications({ memberId, push }: Props) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  // L'avviso a chi non le ha attive; mai sopra la guida del primo accesso
  const [remind, setRemind] = useState(() => localStorage.getItem('countdown-esami:guide-seen') !== null)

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
      // senza rete non si sa: la campanella non compare
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [push, memberId])

  // Su iPhone l'app resta in memoria: tornarci dopo un pezzo vale come riaprirla
  useEffect(() => {
    let left = 0
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') left = Date.now()
      else if (left && Date.now() - left > REOPEN) setRemind(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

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

  const close = useCallback(() => {
    setOpen(false)
    setRemind(false)
  }, [])

  if (!state || state === 'unsupported') return null

  const popup = !open && remind && state !== 'on'
  const enable = () => act(() => push.enable(memberId))

  return (
    <>
      <button
        className={`help-btn bell ${state === 'on' ? '' : 'off'}`}
        aria-haspopup="dialog"
        aria-label={state === 'on' ? 'Notifiche attive' : 'Notifiche da attivare'}
        onClick={() => setOpen(true)}
      >
        🔔
      </button>

      {(open || popup) && (
        <Sheet label={open ? 'Notifiche' : 'Attiva le notifiche'} onClose={close}>
          {state === 'on' && (
            <>
              <p>Notifiche attive su questo telefono.</p>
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
              <p className="muted">Esami di domani, serie a rischio, il riassunto della domenica e quando un amico ne passa uno.</p>
              <button className="primary full" disabled={busy} onClick={enable}>
                Attiva
              </button>
            </>
          )}
          {state === 'install' && (
            <p>Per le notifiche metti l’app sulla schermata Home: in Safari Condividi → “Aggiungi alla schermata Home”.</p>
          )}
          {state === 'denied' && <p>🔕 Le notifiche sono bloccate: riattivale in Impostazioni → Notifiche → Esami.</p>}
          {note && (
            <p className="small" role="status">
              {note}
            </p>
          )}
          {popup && (
            <button className="link muted small later" onClick={close}>
              Non ora
            </button>
          )}
        </Sheet>
      )}
    </>
  )
}

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  useScrollLock(true)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet card notify" role="dialog" aria-modal="true" aria-label={label}>
        <div className="sheet-head">
          <h3>🔔 {label}</h3>
          <button className="sheet-close" aria-label="Chiudi" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
