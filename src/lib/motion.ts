import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type RefObject } from 'react'

/** True while the element is on screen. Used to pause every live demo when it scrolls away. */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px') {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootMargin])
  return inView
}

export function useReduced() {
  return useReducedMotion() ?? false
}

class Cancelled extends Error {}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface LoopCtx {
  /** Waits `ms` of on-screen time. Time does not advance while the demo is off screen or the tab is hidden. */
  sleep: (ms: number) => Promise<void>
}

/**
 * Runs an async demo script forever while `enabled`. The script pauses (not restarts) whenever
 * `active` goes false, so scrolling away and back resumes where it left off.
 */
export function useLoop(active: boolean, enabled: boolean, body: (ctx: LoopCtx) => Promise<void>) {
  const activeRef = useRef(active)
  const bodyRef = useRef(body)

  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    bodyRef.current = body
  })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false

    const sleep = async (ms: number) => {
      // yield first so a loop cancelled in the same tick (StrictMode remount, fast unmount) never
      // resumes past a zero-length sleep and writes stale lines
      await Promise.resolve()
      let left = ms
      while (left > 0) {
        if (cancelled) throw new Cancelled()
        if (!activeRef.current || document.hidden) {
          await delay(350)
          continue
        }
        const step = Math.min(left, 250)
        await delay(step)
        left -= step
      }
      if (cancelled) throw new Cancelled()
    }

    void (async () => {
      try {
        while (!cancelled) await bodyRef.current({ sleep })
      } catch (error) {
        if (!(error instanceof Cancelled)) console.error(error)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [enabled])
}

/** Cursor-reactive specular highlight for `.glass` panels. */
export function useSpecular<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(hover: hover)').matches) return
    let raf = 0
    let x = 0
    let y = 0
    const apply = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${x - r.left}px`)
      el.style.setProperty('--my', `${y - r.top}px`)
    }
    const move = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      if (!raf) raf = requestAnimationFrame(apply)
    }
    const enter = () => el.style.setProperty('--spec', '1')
    const leave = () => el.style.setProperty('--spec', '0.35')
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
    }
  }, [])
  return ref
}
