import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useReduced } from '../lib/motion'
import { createHeroScene, type HeroSceneHandle } from './heroScene'

const ease = [0.16, 1, 0.3, 1] as const
const AGENTS = ['Claude Code', 'Codex', 'OpenCode', 'Gemini', 'Copilot', '+35 more']

/**
 * Full-screen 3D intro. The section is taller than the viewport and its stage is sticky,
 * so the first screen of scrolling drives the scene (word bursts apart, camera dives in)
 * before the regular hero copy slides up underneath.
 */
export function HeroIntro() {
  const reduced = useReduced()
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HeroSceneHandle | null>(null)
  const [ready, setReady] = useState(false)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const overlayOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0])
  const overlayY = useTransform(scrollYProgress, [0, 0.4], [0, -80])
  const hintOpacity = useTransform(scrollYProgress, [0, 0.1], [1, 0])
  // the regular hero copy starts rising over the stage halfway through the pin (see Hero's negative margin),
  // so the scene dissolves into a soft black fade instead of leaving an empty screen behind
  const stageOpacity = useTransform(scrollYProgress, [0.55, 0.98], [1, 0])
  const stageScale = useTransform(scrollYProgress, [0.5, 1], [1, 0.94])
  const fadeOpacity = useTransform(scrollYProgress, [0.3, 0.75], [0, 1])

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    // the scene's burst completes over the first ~85% of the pinned scroll
    sceneRef.current?.setScroll(Math.min(1, Math.max(0, v / 0.85)))
  })

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let disposed = false
    let handle: HeroSceneHandle | null = null

    const start = () => {
      if (disposed) return
      try {
        handle = createHeroScene(stage, { reduced })
        sceneRef.current = handle
        handle.setScroll(Math.min(1, scrollYProgress.get() / 0.85))
      } catch (err) {
        console.error('Hero scene failed to start', err)
      }
      setReady(true)
    }

    // the wordmark is rasterised from the display font, so wait for it (but never longer than 1.2s)
    const fontReady = document.fonts?.load('700 200px "Bricolage Grotesque"') ?? Promise.resolve()
    Promise.race([fontReady, new Promise((r) => setTimeout(r, 1200))]).then(start, start)

    const io = new IntersectionObserver(([e]) => handle?.setActive(e.isIntersecting))
    io.observe(stage)

    return () => {
      disposed = true
      io.disconnect()
      handle?.dispose()
      sceneRef.current = null
    }
  }, [reduced, scrollYProgress])

  return (
    <section ref={sectionRef} id="top" aria-label="Vshu" className="relative h-[200svh]">
      <motion.div style={{ opacity: stageOpacity, scale: stageScale }} className="sticky top-0 h-svh w-full overflow-hidden">
        <div ref={stageRef} className="absolute inset-0 cursor-crosshair touch-pan-y" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_100%_at_50%_45%,transparent_55%,#000_100%)]"
        />
        {/* bottom-up fade that the hero copy rises out of */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: fadeOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-black via-black/80 to-transparent"
        />

        {/* overlay copy */}
        <motion.div
          style={{ opacity: overlayOpacity, y: overlayY }}
          className="pointer-events-none absolute inset-0 mx-auto flex max-w-[1240px] flex-col items-center justify-between px-5 pt-24 pb-10 text-center sm:px-8 sm:pt-28 sm:pb-12"
        >
          <motion.p
            initial={reduced ? undefined : { opacity: 0, y: -12, filter: 'blur(6px)' }}
            animate={ready ? { opacity: 1, y: 0, filter: 'blur(0px)' } : undefined}
            transition={{ duration: 1, delay: 0.6, ease }}
            className="inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-4 py-1.5 font-mono text-[10.5px] tracking-[0.16em] text-accent-hi uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm sm:text-[11px]"
          >
            <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />
            Agentic Development Environment
          </motion.p>

          {/* the wordmark itself is drawn in WebGL; this keeps it readable for assistive tech */}
          <h2 className="sr-only">vshu</h2>

          <div className="flex flex-col items-center">
            <motion.p
              initial={reduced ? undefined : { opacity: 0, y: 18, filter: 'blur(8px)' }}
              animate={ready ? { opacity: 1, y: 0, filter: 'blur(0px)' } : undefined}
              transition={{ duration: 1.1, delay: 2.4, ease }}
              className="font-display text-[clamp(1.15rem,3.4vw,2.1rem)] leading-tight font-medium text-white"
            >
              Parallel agents. <span className="text-dim">Separate worktrees.</span>{' '}
              <span className="chrome">One window.</span>
            </motion.p>

            <ul className="mt-5 flex max-w-[44rem] flex-wrap items-center justify-center gap-2 sm:mt-6">
              {AGENTS.map((a, i) => (
                <motion.li
                  key={a}
                  initial={reduced ? undefined : { opacity: 0, y: 10, scale: 0.92 }}
                  animate={ready ? { opacity: 1, y: 0, scale: 1 } : undefined}
                  transition={{ duration: 0.7, delay: 2.75 + i * 0.08, ease }}
                  className="rounded-full border border-line bg-black/40 px-3 py-1 font-mono text-[10.5px] text-dim backdrop-blur-sm sm:text-[11px]"
                >
                  {a}
                </motion.li>
              ))}
            </ul>

            <motion.div
              style={{ opacity: hintOpacity }}
              initial={reduced ? undefined : { opacity: 0 }}
              animate={ready ? { opacity: 1 } : undefined}
              transition={{ duration: 1, delay: 3.4 }}
              className="mt-10 flex flex-col items-center gap-3 sm:mt-14"
            >
              <span className="hidden font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase sm:block">
                Move · click to ripple · hold to pull
              </span>
              <a
                href="#overview"
                className="pointer-events-auto group flex flex-col items-center gap-2 font-mono text-[10.5px] tracking-[0.18em] text-dim uppercase transition-colors hover:text-white"
              >
                Scroll
                <span className="relative block h-10 w-px overflow-hidden bg-white/10">
                  <span className="absolute inset-x-0 top-0 h-1/2 animate-[scroll-cue_1.8s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-white to-transparent" />
                </span>
              </a>
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  )
}
