import { useCallback, useEffect, useRef, useState } from 'react'

const SECONDS = 5

interface Action {
  message: string
  undo: () => void
  /** eseguito se non si annulla (per esempio la cancellazione vera) */
  commit?: () => void
}

/** Barra "Annulla" in basso per 5 secondi, al posto delle finestre di conferma. */
export function useUndo() {
  const [shown, setShown] = useState<(Action & { n: number }) | null>(null)
  const pending = useRef<Action | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const count = useRef(0)

  const close = useCallback((commit: boolean) => {
    clearTimeout(timer.current)
    const action = pending.current
    pending.current = null
    setShown(null)
    if (commit) action?.commit?.()
  }, [])

  const show = useCallback(
    (action: Action) => {
      close(true) // un'azione nuova rende definitiva la precedente
      pending.current = action
      setShown({ ...action, n: ++count.current })
      timer.current = setTimeout(() => close(true), SECONDS * 1000)
    },
    [close],
  )

  // Se si chiude o si lascia l'app, quello che era in attesa si fa subito
  useEffect(() => {
    const leave = () => close(true)
    const hide = () => document.visibilityState === 'hidden' && close(true)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [close])

  const bar = shown && (
    <div className="undo-bar" role="status" key={shown.n}>
      <span>{shown.message}</span>
      <button
        onClick={() => {
          const { undo } = shown
          close(false)
          undo()
        }}
      >
        Annulla
      </button>
    </div>
  )

  return { show, bar }
}
