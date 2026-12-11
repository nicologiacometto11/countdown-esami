import { useEffect, useState } from 'react'

const BUNDLE = /assets\/index-[\w-]+\.js/

/**
 * L'app sulla Home di iPhone riprende da dov'era senza ricaricare: quando ci si torna,
 * controlla se online c'è una versione nuova e lo dice. Non ricarica da sola,
 * per non far perdere quello che si sta scrivendo.
 */
export function UpdateNotice() {
  const [outdated, setOutdated] = useState(false)

  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      const current = document.querySelector('script[type="module"][src]')?.getAttribute('src')?.match(BUNDLE)?.[0]
      if (!current) return // in locale non c'è un file pubblicato da confrontare
      try {
        const res = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' })
        const latest = (await res.text()).match(BUNDLE)?.[0]
        if (res.ok && latest && latest !== current) setOutdated(true)
      } catch {
        /* senza rete: si ricontrolla la prossima volta */
      }
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  if (!outdated) return null
  return (
    <button className="primary update" onClick={() => location.reload()}>
      🔄 Nuova versione: Aggiorna
    </button>
  )
}
