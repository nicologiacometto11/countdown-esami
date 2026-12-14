import { useEffect, useRef } from 'react'

/** quanto bisogna trascinare per chiudere, oppure quanto poco se il colpo è deciso */
const FAR = 140
const FLICK = 50
const FAST = 0.6 // px al millisecondo

/**
 * Chiude un pannello trascinandolo verso il basso, come quelli di iPhone.
 * Vale solo se il pannello è in cima: più giù il dito serve a scorrere.
 */
export function useSwipeClose<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let from: number | null = null
    let fromX = 0
    let since = 0
    let dy = 0

    const reset = () => {
      from = null
      dy = 0
      el.style.transition = 'transform .25s ease-out'
      el.style.transform = ''
    }
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1 || el.scrollTop > 0) return
      from = e.touches[0].clientY
      fromX = e.touches[0].clientX
      since = performance.now()
      dy = 0
      el.style.transition = 'none'
    }
    const move = (e: TouchEvent) => {
      if (from === null) return
      dy = e.touches[0].clientY - from
      // verso l'alto o di lato è uno scorrimento: si lascia fare al browser
      if (!el.style.transform && (dy <= 0 || Math.abs(e.touches[0].clientX - fromX) > dy)) return reset()
      e.preventDefault()
      el.style.transform = `translateY(${Math.max(0, dy)}px)`
    }
    const end = () => {
      if (from === null) return
      const fast = dy > FLICK && dy / Math.max(1, performance.now() - since) > FAST
      if (dy > FAR || fast) onClose()
      else reset()
    }

    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', reset)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', reset)
    }
  }, [onClose])

  return ref
}
