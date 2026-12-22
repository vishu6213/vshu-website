import { motion, useScroll, useTransform } from 'framer-motion'
import { useRef, type ReactNode } from 'react'
import { useReduced } from '../lib/motion'

/**
 * Scroll-linked hand-over between sections: a section lifts and brightens as it rises into view and
 * dims a little as it leaves. Only translate + opacity are animated (compositor-only, no re-raster),
 * because these wrappers are thousands of pixels tall and scale/3D tilt made scrolling stutter.
 */
export function ScrollScene({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduced = useReduced()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start end', 'start 40%'] })
  const { scrollYProgress: leave } = useScroll({ target: ref, offset: ['end 50%', 'end start'] })
  const y = useTransform(enter, [0, 1], [70, 0])
  const opacity = useTransform([enter, leave], ([a, b]: number[]) => Math.min(1, 0.2 + a * 0.8) * (1 - 0.45 * b))

  if (reduced) return <div ref={ref} className={className}>{children}</div>
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y, opacity }}>{children}</motion.div>
    </div>
  )
}
