import { useState } from 'react'

const KEY = 'countdown-esami:install-hint'

/** Solo iPhone/iPad, solo dal browser, e solo finché non lo si chiude. */
function shouldShow(): boolean {
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return false
  if ((navigator as { standalone?: boolean }).standalone) return false
  return localStorage.getItem(KEY) === null
}

export function InstallHint() {
  const [show, setShow] = useState(shouldShow)
  if (!show) return null

  return (
    <aside className="card install">
      <b>📲 Mettila sulla schermata Home</b>
      <ol>
        <li>
          Tocca <b>Condividi</b>{' '}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
          </svg>{' '}
          (se non lo vedi, tocca prima ···)
        </li>
        <li>
          Scegli <b>Aggiungi alla schermata Home</b>
        </li>
      </ol>
      <p className="muted small">Aperta da WhatsApp o Instagram? Prima aprila in Safari.</p>
      <button
        className="primary full"
        onClick={() => {
          localStorage.setItem(KEY, 'visto')
          setShow(false)
        }}
      >
        Ho capito
      </button>
    </aside>
  )
}
