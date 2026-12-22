import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect } from 'react'

let instance: Lenis | null = null

/** Smooth-scrolls to an element or y offset, through Lenis when it is running. */
export function scrollToTarget(target: HTMLElement | number, offset = 0) {
  if (instance) {
    instance.scrollTo(target, { offset, duration: 1.4 })
    return
  }
  if (typeof target === 'number') window.scrollTo({ top: target + offset, behavior: 'smooth' })
  else target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/**
 * Inertial page scrolling. Native scroll position stays the source of truth, so framer-motion's
 * useScroll and position: sticky keep working. Skipped entirely for reduced-motion users.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
      // terminals, chat logs and code panes keep their own native scroll
      allowNestedScroll: true,
      anchors: { offset: -80, duration: 1.4 },
      autoRaf: true,
    })
    instance = lenis
    return () => {
      lenis.destroy()
      if (instance === lenis) instance = null
    }
  }, [])
}
