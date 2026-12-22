import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { createHeroScene, type HeroSceneHandle } from './heroScene'

const ease = [0.16, 1, 0.3, 1] as const
const AGENTS = ['Claude Code', 'Codex', 'OpenCode', 'Gemini', 'Copilot', '+35 more']

/**
 * Full-screen 3D intro. The section is taller than the viewport and its stage is sticky, so the first
 * screen of scrolling drives the scene: the wordmark bursts and re-forms as four lanes of light (one per
 * agent) under a big-type caption, then the regular hero copy slides up underneath.
 */
export function HeroIntro() {
  const reduced = useReduced()
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HeroSceneHandle | null>(null)
  const [ready, setReady] = useState(false)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const overlayOpacity = useTransform(scrollYProgress, [0, 0.14], [1, 0])
  const overlayY = useTransform(scrollYProgress, [0, 0.2], [0, -60])
  const hintOpacity = useTransform(scrollYProgress, [0, 0.1], [1, 0])
  // the regular hero copy starts rising over the stage halfway through the pin (see Hero's negative margin),
  // so the scene dissolves into a soft black fade instead of leaving an empty screen behind
  const stageOpacity = useTransform(scrollYProgress, [0.55, 0.98], [1, 0])
  const fadeOpacity = useTransform(scrollYProgress, [0.3, 0.75], [0, 1])

  // the WebGL scene only renders while its stage is on screen and not yet faded out
  const onScreen = useRef(true)
  const faded = useRef(false)
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const f = v > 0.97
    if (f !== faded.current) {
      faded.current = f
      sceneRef.current?.setActive(onScreen.current && !f)
    }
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
        // the observers may have fired before the scene existed (e.g. page opened mid-way down)
        faded.current = scrollYProgress.get() > 0.97
        handle.setActive(onScreen.current && !faded.current)
      } catch (err) {
        console.error('Hero scene failed to start', err)
      }
      setReady(true)
    }

    // the wordmark is rasterised from the display font, so wait for it (but never longer than 1.2s)
    const fontReady = document.fonts?.load('700 200px "Bricolage Grotesque"') ?? Promise.resolve()
    Promise.race([fontReady, new Promise((r) => setTimeout(r, 1200))]).then(start, start)

    const io = new IntersectionObserver(([e]) => {
      onScreen.current = e.isIntersecting
      handle?.setActive(e.isIntersecting && !faded.current)
    })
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
      <motion.div style={{ opacity: stageOpacity }} className="sticky top-0 h-svh w-full overflow-hidden">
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

        {/* editorial corner meta, fades with the overlay */}
        <motion.div
          style={{ opacity: overlayOpacity }}
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-[1240px] items-start justify-between px-5 pt-[84px] font-mono text-[10.5px] text-faint sm:px-8 sm:pt-24 sm:text-[11px]"
        >
          <motion.div
            initial={reduced ? undefined : { opacity: 0, x: -16 }}
            animate={ready ? { opacity: 1, x: 0 } : undefined}
            transition={{ duration: 1.1, delay: 0.5, ease }}
            className="leading-[1.7]"
          >
            <span className="text-dim">N°01</span>
            <span className="mx-2 inline-block h-px w-6 translate-y-[-3px] bg-white/20 align-middle sm:w-10" />
            made for Windows 10 &amp; 11
            <span className="block text-white/25">a desk for your coding agents</span>
          </motion.div>
          <motion.div
            initial={reduced ? undefined : { opacity: 0, x: 16 }}
            animate={ready ? { opacity: 1, x: 0 } : undefined}
            transition={{ duration: 1.1, delay: 0.7, ease }}
            className="hidden max-w-[52%] text-right lg:block"
          >
            <TypedCommand enabled={ready && !reduced} />
          </motion.div>
        </motion.div>

        {/* overlay copy */}
        <motion.div
          style={{ opacity: overlayOpacity, y: overlayY }}
          className="pointer-events-none absolute inset-0 mx-auto flex max-w-[1240px] flex-col items-center justify-between px-5 pt-24 pb-10 text-center sm:px-8 sm:pt-28 sm:pb-12"
        >
          {/* keeps the tagline block pinned to the bottom of the stage */}
          <span aria-hidden="true" />

          {/* the wordmark itself is drawn in WebGL; this keeps it readable for assistive tech */}
          <h2 className="sr-only">vshu</h2>

          <div className="flex flex-col items-center">
            <motion.p
              initial={reduced ? undefined : { opacity: 0, y: 22 }}
              animate={ready ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 1.1, delay: 2.4, ease }}
              className="font-display text-[clamp(1.15rem,3.4vw,2.1rem)] leading-tight font-medium text-white"
            >
              Parallel agents. <span className="text-dim">Separate worktrees.</span>{' '}
              <span className="chrome">One window.</span>
            </motion.p>

            <ul className="mt-5 flex max-w-[44rem] flex-wrap items-center justify-center gap-y-1 font-mono text-[11px] text-faint sm:mt-6 sm:text-[12px]">
              {AGENTS.map((a, i) => (
                <motion.li
                  key={a}
                  initial={reduced ? undefined : { opacity: 0, y: 10 }}
                  animate={ready ? { opacity: 1, y: 0 } : undefined}
                  transition={{ duration: 0.7, delay: 2.75 + i * 0.08, ease }}
                  className="flex items-center"
                >
                  {i > 0 && <span className="mx-2.5 text-white/15 sm:mx-3">/</span>}
                  <span className={i === AGENTS.length - 1 ? 'text-dim' : 'transition-colors hover:text-white'}>{a}</span>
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

const COMMANDS = [
  { cmd: 'vshu worktree create --name checkout-vat --agent claude', out: 'worktree ready · claude is working' },
  { cmd: 'vshu worktree create --name fix-login --agent codex', out: 'worktree ready · codex is working' },
  { cmd: 'vshu terminal wait --for tui-idle', out: 'codex is waiting on you' },
  { cmd: 'vshu status', out: '2 running · 1 needs you · 0 merged' },
]

/** A shell prompt in the stage corner that keeps typing the kind of thing you do in Vshu all day. */
function TypedCommand({ enabled }: { enabled: boolean }) {
  const [text, setText] = useState(enabled ? '' : COMMANDS[0].cmd)
  const [ok, setOk] = useState(false)
  const [out, setOut] = useState(COMMANDS[0].out)
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  useLoop(inView, enabled, async ({ sleep }) => {
    for (const { cmd, out: result } of COMMANDS) {
      setOk(false)
      setOut(result)
      for (let i = 1; i <= cmd.length; i++) {
        setText(cmd.slice(0, i))
        await sleep(cmd[i - 1] === ' ' ? 70 : 34 + Math.random() * 40)
      }
      await sleep(420)
      setOk(true)
      await sleep(1900)
      for (let i = cmd.length; i >= 0; i -= 3) {
        setText(cmd.slice(0, i))
        await sleep(14)
      }
      await sleep(260)
    }
  })
  return (
    <div ref={ref} className="leading-[1.7]">
      <span className="text-white/25">PS C:\acme-web&gt; </span>
      <span className="text-dim">{text}</span>
      <span className="ml-0.5 inline-block h-[1.05em] w-[0.5em] translate-y-[2px] animate-pulse bg-white/60" />
      <span className={`block transition-opacity duration-300 ${ok ? 'text-emerald-300/70 opacity-100' : 'opacity-0'}`}>
        ✓ {out}
      </span>
    </div>
  )
}
