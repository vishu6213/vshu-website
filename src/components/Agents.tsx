import { AnimatePresence, animate, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { Reveal, SectionHead } from './ui'

const EASE = [0.16, 1, 0.3, 1] as const

const LOGOS: Record<string, string> = {
  'Claude Code': '/assets/claude-logo.svg',
  'Droid (Factory)': '/assets/droid-logo.svg',
  MiniMax: '/assets/minimax.svg',
}

const TIERS = [
  {
    name: 'Deep integration',
    note: 'usage meters, account switching, hooks, chat view',
    agents: ['Claude Code', 'Codex', 'Antigravity', 'Cursor CLI', 'ZCode'],
  },
  {
    name: 'Hooks & live status',
    note: 'status in the sidebar, setup on first launch',
    agents: ['OpenCode', 'Droid (Factory)', 'MiniMax', 'Pi', 'OMP', 'Prime Agent', 'DeepSeek Harness', 'Command Code', 'Ante'],
  },
  {
    name: 'One-click setup',
    note: 'installed, launched and tracked in a PTY',
    agents: [
      'Claude Agent Teams',
      'GitHub Copilot CLI',
      'Grok',
      'Aider',
      'Goose',
      'Amp',
      'Kilocode',
      'Kiro',
      'Charm Crush',
      'Auggie',
      'Autohand',
      'Cline',
      'CodeBuddy',
      'Codebuff',
      'Freebuff',
      'Continue',
      'Devin',
      'Kimi',
      'Mistral Vibe',
      'Qwen Code',
      'Rovo Dev',
      'Hermes',
      'OpenClaw',
      'Trae',
    ],
  },
]

const ALL = TIERS.flatMap((t) => t.agents)
const ROW = ALL.slice(0, 20)

function Name({ name }: { name: string }) {
  const logo = LOGOS[name]
  return (
    <span className="inline-flex items-center gap-2.5">
      {logo && <img src={logo} alt="" className="size-[0.9em] shrink-0" aria-hidden="true" />}
      {name}
    </span>
  )
}

/** Counts from 0 to `to` once the element scrolls into view. */
function CountUp({ to, reduced }: { to: number; reduced: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref)
  const done = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !inView || done.current) return
    done.current = true
    if (reduced) {
      el.textContent = String(to).padStart(2, '0')
      return
    }
    const ctl = animate(0, to, {
      duration: 1.4,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = String(Math.round(v)).padStart(2, '0')
      },
    })
    return () => ctl.stop()
  }, [inView, to, reduced])
  return (
    <span ref={ref} className="font-mono text-[11px] text-faint tabular-nums">
      {reduced ? String(to).padStart(2, '0') : '00'}
    </span>
  )
}

/** Headline words blur in one after another. */
function Headline() {
  const words: { w: string; dim: boolean }[] = [
    { w: 'Bring', dim: false },
    { w: 'the', dim: false },
    { w: 'agent', dim: false },
    { w: 'you', dim: true },
    { w: 'already', dim: true },
    { w: 'pay', dim: true },
    { w: 'for.', dim: true },
  ]
  return (
    <>
      {words.map((x, i) => (
        <motion.span
          key={x.w}
          className={`inline-block ${x.dim ? 'text-dim' : ''}`}
          initial={{ opacity: 0, y: '0.4em' }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-10% 0px' }}
          transition={{ duration: 0.9, delay: 0.05 + i * 0.07, ease: EASE }}
        >
          {x.w}
          {i < words.length - 1 ? ' ' : ''}
        </motion.span>
      ))}
    </>
  )
}

/**
 * Marquee driven by rAF: drifts on its own, speeds up with scroll velocity, eases to a stop on hover,
 * and lifts whichever name is passing through the centre of the strip.
 */
function Marquee({ reduced }: { reduced: boolean }) {
  const strip = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLSpanElement | null)[]>([])
  const inView = useInView(strip)
  const hover = useRef(false)

  useEffect(() => {
    const el = strip.current
    const tr = track.current
    if (!el || !tr || reduced || !inView) return
    let raf = 0
    let last = performance.now()
    let x = Number(tr.dataset.x ?? 0)
    let speed = 60
    let lastScroll = window.scrollY
    let boost = 0
    // item centres in track coordinates; offsetLeft ignores the track's transform
    let centres: number[] = []
    let half = 0
    let stripW = el.clientWidth
    const lastK: number[] = []
    const measure = () => {
      stripW = el.clientWidth
      // offsetLeft is relative to the strip (the positioned ancestor) and ignores the track's transform
      centres = items.current.map((it) => (it ? it.offsetLeft + it.offsetWidth / 2 : 0))
      half = tr.scrollWidth / 2
    }
    const ro = new ResizeObserver(() => {
      centres = []
    })
    ro.observe(el)
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const sy = window.scrollY
      const dv = (sy - lastScroll) / Math.max(dt, 0.001)
      lastScroll = sy
      boost += (Math.max(-900, Math.min(900, dv)) * 0.5 - boost) * Math.min(1, dt * 4)
      const target = hover.current ? 0 : 60 + boost
      speed += (target - speed) * Math.min(1, dt * (hover.current ? 5 : 3))
      x -= speed * dt
      if (!centres.length) measure()
      if (half > 0) {
        if (x <= -half) x += half
        if (x > 0) x -= half
      }
      tr.style.transform = `translate3d(${x}px,0,0)`
      // focus: items near the centre of the strip scale up and brighten (cached layout, no reads per frame)
      const cx = stripW / 2
      items.current.forEach((it, i) => {
        if (!it) return
        const d = Math.abs(centres[i] + x - cx) / (stripW * 0.5)
        const f = Math.max(0, 1 - d)
        const k = Math.round(f * f * (3 - 2 * f) * 50) / 50
        if (lastK[i] === k) return
        lastK[i] = k
        it.style.opacity = String(0.32 + k * 0.68)
        it.style.transform = `scale(${0.9 + k * 0.14})`
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      tr.dataset.x = String(x)
    }
  }, [inView, reduced])

  const setItem = useCallback((i: number) => (node: HTMLSpanElement | null) => {
    items.current[i] = node
  }, [])

  return (
    <div
      ref={strip}
      onPointerEnter={() => {
        hover.current = true
      }}
      onPointerLeave={() => {
        hover.current = false
      }}
      className="relative mb-12 overflow-hidden border-y border-line py-5 sm:mb-16 sm:py-7 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[38%] -translate-x-1/2 bg-[radial-gradient(50%_60%_at_50%_50%,rgba(180,200,230,0.07),transparent)]" />
      <div
        ref={track}
        className={`flex w-max gap-10 font-display text-[clamp(1.5rem,3.4vw,2.6rem)] font-medium whitespace-nowrap text-white will-change-transform sm:gap-12 ${
          reduced ? 'marquee text-white/85' : ''
        }`}
      >
        {[...ROW, ...ROW].map((n, i) => (
          <span key={i} className="flex items-center gap-10 sm:gap-12">
            <span ref={setItem(i)} className="inline-block origin-center ">
              <Name name={n} />
            </span>
            <span className="text-faint">/</span>
          </span>
        ))}
      </div>
    </div>
  )
}

type Live = 'running' | 'needs-you' | 'done' | 'idle'
const LIVE_CYCLE: Live[] = ['running', 'running', 'needs-you', 'done', 'idle']
const LIVE_STYLE: Record<Live, string> = {
  running: 'border-accent/40 text-accent-hi',
  'needs-you': 'border-warn/40 text-warn',
  done: 'border-emerald-400/30 text-emerald-300',
  idle: 'border-line text-faint',
}

type Install = { p: number; done: boolean; by: 'auto' | 'you' }

export function Agents() {
  const reduced = useReduced()
  const cols = useRef<HTMLDivElement>(null)
  const inView = useInView(cols)
  const [tick, setTick] = useState(0)
  const [hovered, setHovered] = useState<Record<number, string | null>>({})
  const [installs, setInstalls] = useState<Record<string, Install>>({})
  const timers = useRef<Map<string, number>>(new Map())

  // shared heartbeat for meters and status chips
  useEffect(() => {
    if (!inView || reduced) return
    const id = window.setInterval(() => setTick((t) => t + 1), 1400)
    return () => window.clearInterval(id)
  }, [inView, reduced])

  useEffect(() => {
    const map = timers.current
    return () => {
      for (const id of map.values()) window.clearInterval(id)
      map.clear()
    }
  }, [])

  const install = useCallback((name: string, by: 'auto' | 'you') => {
    if (timers.current.has(name)) return
    setInstalls((s) => ({ ...s, [name]: { p: 0, done: false, by } }))
    const id = window.setInterval(() => {
      setInstalls((s) => {
        const cur = s[name]
        if (!cur) return s
        const p = Math.min(100, cur.p + 9 + Math.random() * 14)
        if (p >= 100) {
          window.clearInterval(timers.current.get(name))
          timers.current.delete(name)
          return { ...s, [name]: { ...cur, p: 100, done: true } }
        }
        return { ...s, [name]: { ...cur, p } }
      })
    }, 160)
    timers.current.set(name, id)
  }, [])

  const installsRef = useRef(installs)
  useEffect(() => {
    installsRef.current = installs
  })

  // auto demo: install one agent at a time, then reset the ones it installed and go again
  useLoop(inView, !reduced, async ({ sleep }) => {
    await sleep(1600)
    const pending = TIERS[2].agents.filter((a) => !installsRef.current[a])
    if (pending.length === 0) {
      await sleep(2500)
      setInstalls((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v.by === 'you')))
      return
    }
    const next = pending[Math.floor(Math.random() * Math.min(4, pending.length))]
    install(next, 'auto')
    await sleep(2600)
  })

  const onHover = (ti: number, a: string | null) => setHovered((h) => ({ ...h, [ti]: a }))

  return (
    <section id="agents" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="07"
          label="Agents"
          title={<Headline />}
          lede="Vshu launches the CLI you have installed under your own account. No proxy, no model markup. These ship preconfigured, and anything else that runs in a terminal works too: set its command in Settings → Agents."
        />
      </div>

      <Marquee reduced={reduced} />

      <div ref={cols} className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-6">
          {TIERS.map((tier, ti) => (
            <Reveal key={tier.name} delay={ti * 0.06} className={ti === 2 ? 'lg:col-span-6' : 'lg:col-span-3'}>
              <h3 className="relative flex items-baseline justify-between border-b border-line pb-3">
                <span className="flex items-center gap-2 text-[15px] font-medium text-white">
                  <span className="relative flex size-1.5">
                    {!reduced && inView && (
                      <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
                    )}
                    <span className="relative size-1.5 rounded-full bg-accent" />
                  </span>
                  {tier.name}
                </span>
                <CountUp to={tier.agents.length} reduced={reduced} />
                {!reduced && (
                  <motion.span
                    aria-hidden
                    className="absolute -bottom-px left-0 h-px w-full origin-left bg-gradient-to-r from-accent/70 via-white/40 to-transparent"
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.2, delay: 0.2 + ti * 0.12, ease: EASE }}
                  />
                )}
              </h3>
              <p className="mt-2 mb-4 font-mono text-[11px] leading-relaxed text-faint">
                {tier.note}
                {ti === 2 && <span className="text-dim"> · click any to install</span>}
              </p>
              <ul
                className={`grid gap-x-4 sm:gap-x-6 ${ti === 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-1'}`}
                onPointerLeave={() => onHover(ti, null)}
              >
                {tier.agents.map((a, ai) => {
                  const inst = installs[a]
                  const live = LIVE_CYCLE[(tick + ai * 2) % LIVE_CYCLE.length]
                  const meter = 18 + ((Math.sin((tick + ai * 3) * 0.9) + 1) / 2) * 70
                  const row = (
                    <>
                      {hovered[ti] === a && (
                        <motion.span
                          layoutId={`ag-hl-${ti}`}
                          className="absolute inset-x-[-8px] inset-y-0.5 -z-10 rounded-lg bg-white/[0.05] ring-1 ring-white/10"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="flex min-w-0 items-center justify-between gap-2">
                        <span className="min-w-0 truncate">
                          <Name name={a} />
                        </span>
                        {ti === 0 && (
                          <span className="flex shrink-0 items-center gap-2" title="usage">
                            <span className="relative h-1 w-10 overflow-hidden rounded-full bg-white/10 sm:w-12">
                              <span
                                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent/60 to-white/80 transition-[width] duration-[1300ms] ease-out"
                                style={{ width: `${reduced ? 40 : meter}%` }}
                              />
                            </span>
                            <span className={`size-1.5 rounded-full ${ai % 2 ? 'bg-accent' : 'bg-emerald-400'} ${reduced ? '' : 'animate-pulse-dot'}`} />
                          </span>
                        )}
                        {ti === 1 && (
                          <span className="relative flex h-5 w-[74px] shrink-0 justify-end overflow-hidden">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={reduced ? 'static' : live}
                                initial={{ y: 14, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -14, opacity: 0 }}
                                transition={{ duration: 0.45, ease: EASE }}
                                className={`rounded-full border px-1.5 py-px font-mono text-[9.5px] leading-[16px] ${LIVE_STYLE[reduced ? 'idle' : live]}`}
                              >
                                {reduced ? 'hooked' : live}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                        )}
                        {ti === 2 && (
                          <span className="shrink-0 font-mono text-[10px]">
                            {inst?.done ? (
                              <motion.span
                                initial={{ scale: 0.4, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                                className="inline-block text-emerald-300"
                              >
                                ✓
                              </motion.span>
                            ) : inst ? (
                              <span className="text-accent-hi tabular-nums">{Math.round(inst.p)}%</span>
                            ) : (
                              <span className="text-faint opacity-0 transition-opacity group-hover:opacity-100">install</span>
                            )}
                          </span>
                        )}
                      </span>
                      {ti === 2 && inst && !inst.done && (
                        <span className="absolute inset-x-0 bottom-[-1px] h-px overflow-hidden">
                          <span
                            className="block h-full bg-gradient-to-r from-accent to-white transition-[width] duration-150"
                            style={{ width: `${inst.p}%` }}
                          />
                        </span>
                      )}
                      {ti === 2 && inst && (
                        <AnimatePresence>
                          {!inst.done ? (
                            <motion.span
                              key="ing"
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="block font-mono text-[10px] text-faint"
                            >
                              installing…
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      )}
                    </>
                  )
                  return (
                    <motion.li
                      key={a}
                      initial={reduced ? false : { opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-5% 0px' }}
                      transition={{ duration: 0.6, delay: Math.min(ai * 0.035, 0.6) + ti * 0.08, ease: EASE }}
                      onPointerEnter={() => onHover(ti, a)}
                      className={`group relative isolate border-b border-line/60 transition-colors hover:text-white ${
                        ti === 0 ? 'font-display text-[17px] text-white sm:text-[19px]' : 'text-[13.5px] text-dim sm:text-[14px]'
                      } ${inst?.done ? 'text-white' : ''}`}
                    >
                      {ti === 2 ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (inst?.done) {
                              setInstalls((s) => {
                                const n = { ...s }
                                delete n[a]
                                return n
                              })
                            } else install(a, 'you')
                          }}
                          className="block w-full cursor-pointer py-2 text-left"
                          aria-label={inst?.done ? `${a} installed — click to reset` : `Install ${a}`}
                        >
                          {row}
                        </button>
                      ) : (
                        <span className="block py-2">{row}</span>
                      )}
                    </motion.li>
                  )
                })}
              </ul>
              {ti === 2 && (
                <p className="mt-4 font-mono text-[10.5px] text-faint">
                  <span className="text-dim tabular-nums">
                    {Object.values(installs).filter((v) => v.done).length}
                  </span>{' '}
                  / {tier.agents.length} installed in this demo
                </p>
              )}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
