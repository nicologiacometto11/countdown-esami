import { useEffect } from 'react'

/**
 * Ferma la pagina mentre c'è un pannello sopra. Su iPhone `overflow: hidden` non basta:
 * si inchioda il body dov'era e alla chiusura si torna allo stesso punto.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    const y = window.scrollY
    const { style } = document.body
    Object.assign(style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', overflow: 'hidden' })
    return () => {
      Object.assign(style, { position: '', top: '', left: '', right: '', overflow: '' })
      if (y) window.scrollTo(0, y)
    }
  }, [active])
}
