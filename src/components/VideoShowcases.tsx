import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { Bug, Globe, Pause, Play, Sparkles, Volume2, VolumeX } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useReduced } from '../lib/motion'

type ShowcaseSpec = {
  id: string
  index: string
  label: string
  title: string
  accentTitle: string
  description: string
  bullets: readonly string[]
  src: string
  windowTitle: string
  badge: string
  /** accent as "r g b" so it can be used with any alpha */
  rgb: string
  rgb2: string
  icon: typeof Sparkles
}

const SHOWCASES: readonly ShowcaseSpec[] = [
  {
    id: 'pro-prompts',
    index: '01',
    label: 'Prompt Flow in Vshu',
    title: 'Prompts have personality.',
    accentTitle: 'Watch every beat land.',
    description:
      'Use natural, concise prompts across Claude, Codex, OpenCode, and Antigravity — every instruction translates into focused code and UI action.',
    bullets: [
      'Switch models per tab without losing thread context',
      'Stream structured tool calls, diffs, and previews live',
      'Ship clean multi-file edits from a single prompt',
    ],
    src: '/assets/vshu-clawd-loop.mp4',
    windowTitle: 'How to use models in Vshu like a pro',
    badge: 'Prompt Flow',
    rgb: '217 119 87',
    rgb2: '245 194 107',
    icon: Sparkles,
  },
  {
    id: 'bug-finder',
    index: '02',
    label: 'Autonomous Bug Finder',
    title: 'Spot every bug.',
    accentTitle: 'Corner and fix it fast.',
    description:
      'When tests fail or regressions appear, Vshu agents trace the failure path, isolate the root cause, and verify the patch automatically.',
    bullets: [
      'Pinpoint failing lines across isolated Git worktrees',
      'Reproduce edge cases and run targeted vitest checks',
      'Review unified diffs inline before anything merges',
    ],
    src: '/assets/vshu-bug-finder.mp4',
    windowTitle: 'Vshu Bug Finder · Autonomous Hunt',
    badge: 'Auto-Triage',
    rgb: '63 180 149',
    rgb2: '108 224 190',
    icon: Bug,
  },
  {
    id: 'chrome-automation',
    index: '03',
    label: 'Human-in-the-Loop Automation',
    title: 'Real browser automation.',
    accentTitle: 'Human in the loop.',
    description:
      'Drive your live Chrome tabs with a visible cursor via the Vshu Chrome Extension — and take over effortlessly whenever login or verification needs you.',
    bullets: [
      'Turn-1 Chrome control across OpenCode, Claude & Codex',
      'Visible live cursor for clicks, typing, and snapshots',
      'Clean pause & handoff for 2FA, logins, and approvals',
    ],
    src: '/assets/vshu-browser-automation.mp4',
    windowTitle: 'Vshu Chrome Extension · Live Automation',
    badge: 'Live Cursor',
    rgb: '26 115 232',
    rgb2: '167 139 250',
    icon: Globe,
  },
] as const

const ease = [0.16, 1, 0.3, 1] as const

function fmt(s: number) {
  if (!Number.isFinite(s)) return '0:00'
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return `${m}:${r.toString().padStart(2, '0')}`
}

const LG = '(min-width: 1024px)'
function subscribeLg(cb: () => void) {
  const mq = window.matchMedia(LG)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
function useIsLg() {
  return useSyncExternalStore(
    subscribeLg,
    () => window.matchMedia(LG).matches,
    () => false,
  )
}

/** A check mark that draws itself in. */
function Tick({ rgb, delay, reduced }: { rgb: string; delay: number; reduced: boolean }) {
  return (
    <span
      className="relative mt-[3px] grid size-4 shrink-0 place-items-center rounded-full"
      style={{ background: `rgb(${rgb} / 0.14)`, boxShadow: `inset 0 0 0 1px rgb(${rgb} / 0.4)` }}
    >
      <svg viewBox="0 0 16 16" className="size-2.5" aria-hidden="true">
        <motion.path
          d="M3.5 8.5l3 3 6-7"
          fill="none"
          stroke={`rgb(${rgb})`}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay, ease }}
        />
      </svg>
    </span>
  )
}

/** Bullets double as chapters of the video: the one playing right now is highlighted. */
function Bullets({ item, active = -1 }: { item: ShowcaseSpec; active?: number }) {
  const reduced = useReduced()
  return (
    <ul className="relative mt-5 space-y-1 border-t border-line pt-4">
      {item.bullets.map((bullet, i) => {
        const on = active === i
        return (
          <motion.li
            key={bullet}
            initial={reduced ? undefined : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 + i * 0.12, ease }}
            className="relative flex items-start gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors duration-500"
            style={{ color: on ? '#fff' : undefined, background: on ? `rgb(${item.rgb} / 0.08)` : undefined }}
          >
            {on && (
              <motion.span
                layoutId={`cap-${item.id}`}
                className="absolute inset-y-1 left-0 w-0.5 rounded-full"
                style={{ background: `rgb(${item.rgb2})` }}
              />
            )}
            <Tick rgb={item.rgb2} delay={0.35 + i * 0.12} reduced={reduced} />
            <span className={on ? '' : 'text-fg/85'}>{bullet}</span>
          </motion.li>
        )
      })}
    </ul>
  )
}

function VideoFrame({
  item,
  active = true,
  onCaption,
}: {
  item: ShowcaseSpec
  active?: boolean
  onCaption?: (i: number) => void
}) {
  const reduced = useReduced()
  const frameRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const capRef = useRef(-1)
  const onCaptionRef = useRef(onCaption)
  const [playing, setPlaying] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [inView, setInView] = useState(false)
  const [caption, setCaption] = useState(0)
  const Icon = item.icon

  useEffect(() => {
    onCaptionRef.current = onCaption
  }, [onCaption])

  // pointer tilt + glare
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const rotX = useSpring(useTransform(py, [0, 1], [4, -4]), { stiffness: 140, damping: 18 })
  const rotY = useSpring(useTransform(px, [0, 1], [-6, 6]), { stiffness: 140, damping: 18 })
  const glareOpacity = useSpring(0, { stiffness: 120, damping: 20 })
  const glareBg = useTransform(
    [px, py],
    ([x, y]) =>
      `radial-gradient(420px circle at ${(x as number) * 100}% ${(y as number) * 100}%, rgb(255 255 255 / 0.32), transparent 60%)`,
  )
  // magnetic centre button
  const mx = useSpring(0, { stiffness: 200, damping: 16 })
  const my = useSpring(0, { stiffness: 200, damping: 16 })

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    px.set(x)
    py.set(y)
    mx.set((x - 0.5) * 40)
    my.set((y - 0.5) * 30)
    glareOpacity.set(1)
  }
  const onLeave = () => {
    px.set(0.5)
    py.set(0.5)
    mx.set(0)
    my.set(0)
    glareOpacity.set(0)
  }

  // play only while on screen (and, in the deck, only the front card)
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (inView && active && !userPaused) {
      v.play().catch(() => {})
    } else {
      v.pause()
    }
  }, [inView, active, userPaused])

  const paint = useCallback(
    (p: number) => {
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
      if (knobRef.current) knobRef.current.style.left = `${p * 100}%`
      const v = videoRef.current
      if (v && timeRef.current) timeRef.current.textContent = `${fmt(v.currentTime)} / ${fmt(v.duration)}`
      const ci = Math.min(item.bullets.length - 1, Math.floor(p * item.bullets.length))
      if (ci !== capRef.current) {
        capRef.current = ci
        setCaption(ci)
        onCaptionRef.current?.(ci)
      }
    },
    [item.bullets.length],
  )

  // progress driven by rAF so it glides instead of stepping
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const v = videoRef.current
      if (v && v.duration) paint(v.currentTime / v.duration)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, paint])

  const toggle = useCallback(() => setUserPaused((p) => !p), [])

  const seekTo = (e: ReactPointerEvent<HTMLDivElement>) => {
    const v = videoRef.current
    if (!v || !v.duration) return
    const r = e.currentTarget.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    v.currentTime = p * v.duration
    paint(p)
  }
  const jump = (i: number) => {
    const v = videoRef.current
    if (!v || !v.duration) return
    const p = i / item.bullets.length + 0.001
    v.currentTime = p * v.duration
    paint(p)
  }

  const accent = `rgb(${item.rgb})`
  const accent2 = `rgb(${item.rgb2})`

  return (
    <div className="relative [perspective:1400px]">
      <motion.div
        ref={frameRef}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={reduced ? undefined : { rotateX: rotX, rotateY: rotY, transformStyle: 'preserve-3d' }}
        className="group relative rounded-2xl p-px will-change-transform"
      >
        {/* rotating accent border */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-2xl">
          <div
            className="absolute top-1/2 left-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2 animate-[spin_7s_linear_infinite] opacity-70 transition-opacity duration-500 group-hover:opacity-100"
            style={{
              background: `conic-gradient(from 0deg, transparent 0deg, ${accent} 50deg, ${accent2} 90deg, transparent 140deg, transparent 200deg, rgb(255 255 255 / 0.5) 250deg, transparent 300deg)`,
            }}
          />
          <div className="absolute inset-0 rounded-2xl bg-[linear-gradient(180deg,rgb(255_255_255/0.14),rgb(255_255_255/0.04))]" />
        </div>

        <div className="relative overflow-hidden rounded-[15px] bg-[#06070a]">
          {/* title bar */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-white/[0.025] px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                <span className="size-2 rounded-full bg-[#ff5f57]/70" />
                <span className="size-2 rounded-full bg-[#febc2e]/70" />
                <span className="size-2 rounded-full bg-[#28c840]/70" />
              </div>
              <span className="truncate font-mono text-[11px] text-dim">{item.windowTitle}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 font-mono text-[10px] text-faint sm:inline-flex">
                <span
                  className={`size-1.5 rounded-full ${playing ? 'animate-pulse-dot' : ''}`}
                  style={{ backgroundColor: playing ? accent2 : 'rgb(255 255 255 / 0.25)' }}
                />
                {playing ? 'LIVE' : 'PAUSED'}
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px]"
                style={{ borderColor: `rgb(${item.rgb} / 0.4)`, background: `rgb(${item.rgb} / 0.12)`, color: accent2 }}
              >
                <Icon className="size-2.5" />
                {item.badge}
              </span>
            </div>
          </div>

          {/* video */}
          <div className="relative cursor-pointer bg-black" onClick={toggle}>
            <video
              ref={videoRef}
              src={item.src}
              loop
              muted={muted}
              playsInline
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedData={() => setLoaded(true)}
              className={`block aspect-video w-full object-cover transition-[opacity,transform,filter] duration-1000 ease-out ${
                loaded ? 'scale-100 opacity-100 blur-0' : 'scale-[1.04] opacity-0 blur-md'
              }`}
            />
            {!loaded && (
              <div className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,transparent,rgb(255_255_255/0.04),transparent)]" />
            )}

            {/* scanline sheen + pointer glare */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
              style={{ backgroundImage: 'repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 3px)' }}
            />
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-soft-light"
              style={{ opacity: glareOpacity, background: glareBg }}
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_50px_rgba(0,0,0,0.55)]" />

            {/* caption ticker, synced to video time */}
            <div className="pointer-events-none absolute top-3 left-3 max-w-[80%] sm:top-4 sm:left-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={caption}
                  initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease }}
                  className="flex items-center gap-2 rounded-full border border-white/15 bg-black/55 py-1 pr-3 pl-1 font-mono text-[10.5px] text-white/90 backdrop-blur-md"
                >
                  <span
                    className="grid size-5 shrink-0 place-items-center rounded-full text-[9px] font-semibold text-black"
                    style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
                  >
                    {caption + 1}
                  </span>
                  <span className="truncate">{item.bullets[caption]}</span>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* magnetic centre play state */}
            <motion.div
              initial={false}
              animate={{ opacity: userPaused ? 1 : 0 }}
              transition={{ duration: 0.35, ease }}
              className="pointer-events-none absolute inset-0 grid place-items-center bg-black/30"
            >
              <motion.span
                style={{ x: mx, y: my }}
                animate={{ scale: userPaused ? 1 : 0.8 }}
                className="relative grid size-16 place-items-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md"
              >
                <span
                  className="absolute inset-0 animate-ping rounded-full opacity-30"
                  style={{ boxShadow: `0 0 0 2px ${accent2}`, animationDuration: '2.4s' }}
                />
                <Play className="ml-1 size-6" fill="currentColor" />
              </motion.span>
            </motion.div>

            {/* hover controls */}
            <div
              className="absolute inset-x-0 bottom-0 flex translate-y-2 items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-3 pt-10 pb-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:px-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={toggle}
                aria-label={userPaused ? 'Play video' : 'Pause video'}
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:scale-105 hover:bg-white/20"
              >
                {userPaused ? <Play className="ml-0.5 size-3.5" fill="currentColor" /> : <Pause className="size-3.5" fill="currentColor" />}
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute video' : 'Mute video'}
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:scale-105 hover:bg-white/20"
              >
                {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              </button>
              <span ref={timeRef} className="font-mono text-[10.5px] text-white/80 tabular-nums">
                0:00 / 0:00
              </span>
              <div className="ml-auto hidden gap-1 sm:flex">
                {item.bullets.map((b, i) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => jump(i)}
                    aria-label={`Jump to: ${b}`}
                    className="rounded-full px-2 py-0.5 font-mono text-[10px] transition"
                    style={
                      caption === i
                        ? { background: `rgb(${item.rgb} / 0.35)`, color: '#fff' }
                        : { background: 'rgb(255 255 255 / 0.08)', color: 'rgb(255 255 255 / 0.6)' }
                    }
                  >
                    {String(i + 1).padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* scrubbable progress bar with chapter markers */}
          <div
            role="slider"
            aria-label="Seek video"
            aria-valuemin={0}
            aria-valuemax={100}
            tabIndex={0}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              seekTo(e)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seekTo(e)
            }}
            className="group/bar relative h-1.5 w-full cursor-pointer touch-none bg-white/[0.06] transition-[height] duration-200 hover:h-2.5"
          >
            <div
              ref={barRef}
              className="absolute inset-0 origin-left"
              style={{ transform: 'scaleX(0)', background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
            />
            {item.bullets.slice(1).map((b, i) => (
              <span
                key={b}
                aria-hidden="true"
                className="absolute inset-y-0 w-0.5 bg-black/70"
                style={{ left: `${((i + 1) / item.bullets.length) * 100}%` }}
              />
            ))}
            <div
              ref={knobRef}
              aria-hidden="true"
              className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white transition-transform group-hover/bar:scale-100"
              style={{ left: '0%', boxShadow: `0 0 12px ${accent2}` }}
            />
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function Glow({ item, className = '' }: { item: ShowcaseSpec; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-12 -z-10 animate-[glow-breathe_7s_ease-in-out_infinite] rounded-[48px] blur-3xl ${className}`}
      style={{
        background: `radial-gradient(60% 60% at 30% 40%, rgb(${item.rgb} / 0.38), transparent 70%), radial-gradient(50% 50% at 75% 65%, rgb(${item.rgb2} / 0.24), transparent 70%)`,
      }}
    />
  )
}

/* ----------------------------------------------------------------------------------------------
 * Desktop: a pinned "cinema". The deck of three video windows stays in view while scrolling moves
 * through the chapters; the rail on the left fills as you go and the front card flips to the next.
 * --------------------------------------------------------------------------------------------- */

function RailItem({
  item,
  i,
  active,
  progress,
  onSelect,
}: {
  item: ShowcaseSpec
  i: number
  active: boolean
  progress: MotionValue<number>
  onSelect: (i: number) => void
}) {
  const n = SHOWCASES.length
  const fill = useTransform(progress, [i / n, (i + 1) / n], [0, 1], { clamp: true })
  return (
    <button
      type="button"
      onClick={() => onSelect(i)}
      className="group/rail relative flex w-full items-center gap-3 py-2 text-left"
      aria-current={active ? 'step' : undefined}
    >
      <span
        className="w-7 font-mono text-[11px] transition-colors duration-500"
        style={{ color: active ? `rgb(${item.rgb2})` : 'rgb(255 255 255 / 0.3)' }}
      >
        {item.index}
      </span>
      <span className="relative h-px flex-1 overflow-hidden bg-white/10">
        <motion.span
          className="absolute inset-0 origin-left"
          style={{ scaleX: fill, background: `linear-gradient(90deg, rgb(${item.rgb}), rgb(${item.rgb2}))` }}
        />
      </span>
      <span
        className={`w-[11.5rem] truncate font-mono text-[10.5px] tracking-[0.12em] uppercase transition-colors duration-500 ${
          active ? 'text-white' : 'text-faint group-hover/rail:text-dim'
        }`}
      >
        {item.label}
      </span>
    </button>
  )
}

function Cinema() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const anchors = useRef<(HTMLDivElement | null)[]>([])
  const [active, setActive] = useState(0)
  const [caption, setCaption] = useState(0)
  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ['start start', 'end end'] })
  const n = SHOWCASES.length

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    const next = Math.min(n - 1, Math.max(0, Math.floor(p * n * 0.999)))
    setActive((a) => (a === next ? a : next))
  })

  const numY = useTransform(scrollYProgress, [0, 1], [50, -50])
  const select = (i: number) => anchors.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const item = SHOWCASES[active]

  return (
    <div ref={wrapRef} className="relative" style={{ height: `${n * 100}svh` }}>
      {/* anchor targets for #pro-prompts, #bug-finder, #chrome-automation */}
      {SHOWCASES.map((s, i) => (
        <div
          key={s.id}
          id={s.id}
          ref={(el) => {
            anchors.current[i] = el
          }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-px"
          style={{ top: `calc(${i} * ${(n - 1) * 100}svh / ${n} + 2svh)` }}
        />
      ))}

      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-[1240px] grid-cols-12 items-center gap-14 px-8 pt-14">
          {/* copy */}
          <div className="relative col-span-5">
            <motion.div aria-hidden="true" style={{ y: numY }} className="pointer-events-none absolute -top-40 -left-4 select-none">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={item.index}
                  initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -40, filter: 'blur(10px)' }}
                  transition={{ duration: 0.7, ease }}
                  className="block font-display text-[12rem] leading-none font-bold text-transparent"
                  style={{ WebkitTextStroke: `1px rgb(${item.rgb} / 0.25)` }}
                >
                  {item.index}
                </motion.span>
              </AnimatePresence>
            </motion.div>

            <div className="relative mb-8">
              {SHOWCASES.map((s, i) => (
                <RailItem key={s.id} item={s} i={i} active={i === active} progress={scrollYProgress} onSelect={select} />
              ))}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -18, filter: 'blur(8px)' }}
                transition={{ duration: 0.5, ease }}
                className="relative"
              >
                <p className="font-mono text-[11px] tracking-[0.14em] text-faint uppercase">
                  <span style={{ color: `rgb(${item.rgb2})` }}>{item.index}</span> / {item.label}
                </p>
                <h2 className="mt-3 font-display text-[clamp(1.9rem,3.2vw,2.7rem)] leading-[1.06] font-semibold text-white">
                  {item.title} <span className="text-dim">{item.accentTitle}</span>
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-dim">{item.description}</p>
                <Bullets item={item} active={caption} />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* deck */}
          <div className="relative col-span-7">
            {SHOWCASES.map((s, i) => (
              <motion.div
                key={s.id}
                initial={false}
                animate={{ opacity: i === active ? 1 : 0 }}
                transition={{ duration: 0.9, ease }}
                className="absolute inset-0"
              >
                <Glow item={s} />
              </motion.div>
            ))}
            <div className="relative [perspective:1800px]">
              {/* sizer keeps the deck's height: title bar + 16:9 video + progress bar */}
              <div aria-hidden="true" className="invisible">
                <div className="h-[38px]" />
                <div className="aspect-video" />
                <div className="h-1.5" />
              </div>
              {SHOWCASES.map((s, i) => {
                const d = i - active
                return (
                  <motion.div
                    key={s.id}
                    initial={false}
                    animate={
                      d < 0
                        ? { y: -70, z: 120, rotateX: 14, scale: 1.04, opacity: 0, filter: 'blur(6px)' }
                        : {
                            y: -d * 26,
                            z: -d * 80,
                            rotateX: d ? -4 : 0,
                            scale: 1 - d * 0.06,
                            opacity: d === 0 ? 1 : d === 1 ? 0.45 : 0.2,
                            filter: d === 0 ? 'blur(0px)' : 'blur(1.5px)',
                          }
                    }
                    transition={{ duration: 0.85, ease }}
                    className="absolute inset-x-0 top-0 origin-top"
                    style={{ zIndex: 10 - Math.abs(d), pointerEvents: d === 0 ? 'auto' : 'none' }}
                  >
                    <VideoFrame item={s} active={d === 0} onCaption={d === 0 ? setCaption : undefined} />
                  </motion.div>
                )
              })}
            </div>
            <div className="mt-6 flex items-center justify-between font-mono text-[10.5px] text-faint">
              <span>
                chapter <span className="text-white">{item.index}</span> / {String(n).padStart(2, '0')}
              </span>
              <span className="flex items-center gap-2">
                <span className="relative block h-6 w-px overflow-hidden bg-white/10">
                  <span className="absolute inset-x-0 top-0 h-1/2 animate-[scroll-cue_1.8s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-white to-transparent" />
                </span>
                {active < n - 1 ? 'scroll for the next chapter' : 'keep scrolling'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------------------------------------
 * Mobile / reduced motion: stacked chapters with a scroll-linked entrance.
 * --------------------------------------------------------------------------------------------- */

function ShowcaseRow({ item }: { item: ShowcaseSpec }) {
  const reduced = useReduced()
  const rowRef = useRef<HTMLElement>(null)
  const [caption, setCaption] = useState(0)
  const { scrollYProgress } = useScroll({ target: rowRef, offset: ['start end', 'center center'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 22, restDelta: 0.001 })
  const enterTilt = useTransform(smooth, [0, 1], [16, 0])
  const enterScale = useTransform(smooth, [0, 1], [0.9, 1])
  const enterY = useTransform(smooth, [0, 1], [60, 0])
  const enterOpacity = useTransform(smooth, [0, 0.45], [0, 1])

  return (
    <section ref={rowRef} id={item.id} className="relative py-10 sm:py-16">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -left-1 font-display text-[7.5rem] leading-none font-bold text-transparent select-none sm:text-[9rem]"
            style={{ WebkitTextStroke: `1px rgb(${item.rgb} / 0.22)` }}
          >
            {item.index}
          </span>
          <motion.div
            initial={reduced ? undefined : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -15% 0px' }}
            transition={{ duration: 0.8, ease }}
            className="relative"
          >
            <p className="font-mono text-[11px] tracking-[0.14em] text-faint uppercase">
              <span style={{ color: `rgb(${item.rgb2})` }}>{item.index}</span> / {item.label}
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,6vw,2.4rem)] leading-[1.06] font-semibold text-white">
              {item.title} <span className="text-dim">{item.accentTitle}</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-dim">{item.description}</p>
          </motion.div>
        </div>
        <motion.div
          className="relative mt-8"
          style={
            reduced
              ? undefined
              : { rotateX: enterTilt, scale: enterScale, y: enterY, opacity: enterOpacity, transformPerspective: 1400 }
          }
        >
          <Glow item={item} className="opacity-60" />
          <VideoFrame item={item} onCaption={setCaption} />
        </motion.div>
        <Bullets item={item} active={caption} />
      </div>
    </section>
  )
}

export function VideoShowcases() {
  const isLg = useIsLg()
  const reduced = useReduced()
  return (
    <div className="relative overflow-x-clip">
      {isLg && !reduced ? <Cinema /> : SHOWCASES.map((item) => <ShowcaseRow key={item.id} item={item} />)}
    </div>
  )
}
