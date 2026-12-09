import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import {
  Bell,
  Bot,
  CalendarClock,
  Check,
  GitBranch,
  GitMerge,
  Globe,
  Laptop,
  Loader2,
  Lock,
  MousePointer2,
  Play,
  Plus,
  RefreshCw,
  Server,
  Smartphone,
  Terminal,
  Wifi,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { useReduced } from '../lib/motion'
import { SectionHead } from './ui'

const ease = [0.16, 1, 0.3, 1] as const

/* ------------------------------------------------------------------ hooks */

/** True while `ref` is at least partly on screen. */
function useOnScreen<T extends Element>(ref: React.RefObject<T | null>) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return on
}

/** Runs `fn` every `ms` while `active`; stops for good once the user takes over. */
function useAutoCycle(active: boolean, ms: number, fn: () => void) {
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => fnRef.current(), ms)
    return () => clearInterval(id)
  }, [active, ms])
}

/* ------------------------------------------------------------ card shell */

function FeatureCard({
  index,
  kicker,
  badge,
  title,
  children,
  desc,
  onPointerDown,
  className = '',
}: {
  className?: string
  index: number
  kicker: string
  badge: ReactNode
  title: string
  desc: ReactNode
  children: ReactNode
  onPointerDown?: () => void
}) {
  const reduced = useReduced()
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [3.5, -3.5]), { stiffness: 160, damping: 20 })
  const ry = useSpring(useTransform(mx, [0, 1], [-4, 4]), { stiffness: 160, damping: 20 })
  const glowX = useTransform(mx, (v) => `${v * 100}%`)
  const glowY = useTransform(my, (v) => `${v * 100}%`)
  const glow = useTransform([glowX, glowY], ([x, y]) => `radial-gradient(520px circle at ${x} ${y}, rgba(219,229,244,0.10), transparent 45%)`)
  const border = useTransform(
    [glowX, glowY],
    ([x, y]) => `radial-gradient(360px circle at ${x} ${y}, rgba(219,229,244,0.55), rgba(169,191,223,0.12) 40%, transparent 65%)`,
  )
  const hover = useSpring(0, { stiffness: 140, damping: 22 })

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
    hover.set(1)
  }

  return (
    <motion.div
      ref={ref}
      initial={reduced ? undefined : { opacity: 0, y: 50, rotateX: 14, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.9, delay: (index % 2) * 0.12, ease }}
      style={{ transformPerspective: 1200 }}
      className={className}
    >
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={() => {
          mx.set(0.5)
          my.set(0.5)
          hover.set(0)
        }}
        onPointerDown={onPointerDown}
        style={reduced ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 1200 }}
        className="group relative h-full overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.008))] p-4 will-change-transform sm:p-6"
      >
        {/* cursor spotlight + reactive border */}
        <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: glow, opacity: hover }} />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl p-px [mask-composite:exclude] [-webkit-mask-composite:xor] [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)]"
          style={{ background: border, opacity: hover }}
        />
        {/* travelling light along the top edge */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-px w-1/3 animate-[edge-run_6s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent"
          style={{ animationDelay: `${index * 0.9}s` }}
        />

        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">{kicker}</span>
            {badge}
          </div>
          <h3 className="mt-3 font-display text-xl font-semibold text-white">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">{desc}</p>
          <div className="mt-6">{children}</div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** A counter that ticks every `ms` while `active`. With reduced motion it sits at `rest`. */
function useTicker(active: boolean, ms: number, rest: number) {
  const reduced = useReduced()
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!active || reduced) return
    const id = setInterval(() => setTick((t) => t + 1), ms)
    return () => clearInterval(id)
  }, [active, ms, reduced])
  return reduced ? rest : tick
}

const pill = 'rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim'
const pillBtn = `${pill} inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:border-white/25 hover:text-white`
const panel = 'relative overflow-hidden rounded-xl border border-line bg-black/70 p-3 sm:p-4'

function LiveDot({ tone = 'accent' }: { tone?: 'accent' | 'ok' | 'warn' }) {
  const c = tone === 'ok' ? 'bg-emerald-400' : tone === 'warn' ? 'bg-warn' : 'bg-accent'
  return <span className={`inline-block size-1.5 animate-pulse-dot rounded-full ${c}`} />
}

/* ------------------------------------------------- 1 · parallel worktrees */

const LANE_POOL = [
  { agent: 'Claude Code', branch: 'feat/checkout-vat', color: '#d97757', speed: 7 },
  { agent: 'Codex', branch: 'fix/pty-resize', color: '#a9bfdf', speed: 9 },
  { agent: 'OpenCode', branch: 'chore/deps-bump', color: '#9fd3b4', speed: 12 },
  { agent: 'Gemini', branch: 'docs/api-guide', color: '#8ab4f8', speed: 6 },
  { agent: 'Copilot', branch: 'test/login-e2e', color: '#c4b5fd', speed: 8 },
]

function ParallelCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const tick = useTicker(on, 260, 14)
  const [count, setCount] = useState(3)
  const [born, setBorn] = useState<number[]>([0, 0, 0])
  const spawn = () => {
    if (count >= LANE_POOL.length) {
      setCount(3)
      setBorn([tick, tick, tick])
      return
    }
    setBorn((b) => [...b, tick])
    setCount((c) => c + 1)
  }
  const lanes = LANE_POOL.slice(0, count).map((l, i) => {
    const age = Math.max(0, tick - (born[i] ?? 0))
    const p = Math.min(100, ((age * l.speed + i * 23) % 140) * (100 / 110))
    const status = p >= 100 ? 'merged' : p > 82 ? 'review' : 'running'
    return { ...l, p, status }
  })
  const running = lanes.filter((l) => l.status === 'running').length

  return (
    <FeatureCard
      index={0}
      className="lg:col-span-4"
      kicker="Parallel agents"
      badge={
        <button type="button" onClick={spawn} className={pillBtn}>
          <Plus className="size-3" /> {count >= LANE_POOL.length ? 'Reset' : 'Spawn agent'}
        </button>
      }
      title="Every task gets its own git worktree"
      desc="Run several agents at once. Each one works on a real checkout on its own branch, so they never step on each other."
    >
      <div ref={ref} className={panel}>
        <div className="mb-3 flex items-center justify-between font-mono text-[10.5px] text-faint">
          <span>acme-web · {count} worktrees</span>
          <span className="inline-flex items-center gap-1.5">
            <LiveDot /> {running} running
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {lanes.map((l) => (
              <motion.div
                key={l.branch}
                layout
                initial={{ opacity: 0, x: -24, filter: 'blur(6px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.5, ease }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg border border-line bg-white/[0.02] px-3 py-2 sm:grid-cols-[8.5rem_minmax(0,1fr)_5rem]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: l.color, boxShadow: `0 0 10px ${l.color}` }} />
                  <span className="truncate text-[13px] text-white">{l.agent}</span>
                </div>
                <div className="order-3 col-span-2 flex min-w-0 items-center gap-2 sm:order-none sm:col-span-1">
                  <GitBranch className="size-3 shrink-0 text-faint" />
                  <span className="w-28 shrink-0 truncate font-mono text-[10.5px] text-dim sm:w-32">{l.branch}</span>
                  <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{ background: `linear-gradient(90deg, ${l.color}55, ${l.color})` }}
                      animate={{ width: `${l.p}%` }}
                      transition={{ duration: 0.3, ease: 'linear' }}
                    />
                    {l.status === 'running' && (
                      <span className="absolute inset-0 animate-[bar-shine_1.6s_linear_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                    )}
                  </div>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={l.status}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className={`justify-self-end font-mono text-[10.5px] ${
                      l.status === 'merged' ? 'text-emerald-400' : l.status === 'review' ? 'text-warn' : 'text-accent-hi'
                    }`}
                  >
                    {l.status === 'merged' ? '✓ merged' : l.status === 'review' ? '● review' : `${Math.round(l.p)}%`}
                  </motion.span>
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  )
}

/* ------------------------------------------------ 2 · bring your agents */

const AGENTS = [
  { name: 'Claude Code', cmd: 'claude', color: '#d97757', acct: 'your Claude plan' },
  { name: 'Codex', cmd: 'codex', color: '#a9bfdf', acct: 'your ChatGPT plan' },
  { name: 'OpenCode', cmd: 'opencode', color: '#9fd3b4', acct: 'your provider keys' },
  { name: 'Gemini', cmd: 'gemini', color: '#8ab4f8', acct: 'your Google account' },
  { name: 'Copilot', cmd: 'copilot', color: '#c4b5fd', acct: 'your GitHub Copilot' },
]

function AgentsCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const reduced = useReduced()
  const [sel, setSel] = useState(0)
  const [manual, setManual] = useState(false)
  useAutoCycle(on && !manual && !reduced, 2600, () => setSel((s) => (s + 1) % AGENTS.length))
  const a = AGENTS[sel]

  return (
    <FeatureCard
      index={1}
      className="lg:col-span-2"
      kicker="Bring your own agents"
      badge={<span className={pill}>35+ CLIs</span>}
      title="Your accounts. Zero markup."
      desc="Claude Code, Codex, OpenCode, Gemini and 35+ more CLIs run under the plan you already pay for."
    >
      <div ref={ref} className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {AGENTS.map((ag, i) => (
            <button
              key={ag.name}
              type="button"
              onClick={() => {
                setManual(true)
                setSel(i)
              }}
              className={`relative rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
                i === sel ? 'border-transparent text-black' : 'border-line text-dim hover:text-white'
              }`}
            >
              {i === sel && (
                <motion.span layoutId="lf-agent-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <span className="relative">{ag.name}</span>
            </button>
          ))}
          <span className="rounded-full border border-dashed border-line px-2.5 py-1 text-[12px] text-faint">+35 more</span>
        </div>
        <div className={`${panel} min-h-[132px] font-mono text-[11.5px] leading-relaxed`}>
          <AnimatePresence mode="wait">
            <motion.div key={a.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
              <div className="text-white">
                <span className="text-faint">$ </span>
                {a.cmd}
              </div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-1.5 flex items-center gap-2 text-dim">
                <span className="size-2 rounded-full" style={{ background: a.color, boxShadow: `0 0 8px ${a.color}` }} />
                {a.name} · launched in a PTY
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="text-dim">
                billed to <span className="text-accent-hi">{a.acct}</span>
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.05 }} className="text-emerald-400">
                ✓ no proxy · no markup
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  )
}

/* -------------------------------------------------- 3 · review the diff */

const DIFF = [
  { t: ' ', s: 'export function total(cart: Cart) {' },
  { t: '-', s: '  const sub = applyCoupons(cart.items)' },
  { t: '-', s: '  return sub * (1 + VAT)' },
  { t: '+', s: '  const taxed = cart.items.map(withVat)' },
  { t: '+', s: '  return applyCoupons(taxed)' },
  { t: ' ', s: '}' },
]

function DiffCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const reduced = useReduced()
  const [run, setRun] = useState(0)
  const [merged, setMerged] = useState(reduced)
  const tick = useTicker(on && !merged, 520, DIFF.length + 4)
  const shown = reduced ? DIFF.length : Math.min(DIFF.length, Math.max(0, tick - run))
  const ready = shown >= DIFF.length
  const restart = () => {
    setMerged(false)
    setRun(tick)
  }
  // merge on its own a moment after the diff is complete, then start over
  useAutoCycle(on && ready && !reduced, 4200, () => {
    if (merged) restart()
    else setMerged(true)
  })
  const adds = DIFF.filter((d, i) => d.t === '+' && i < shown).length
  const dels = DIFF.filter((d, i) => d.t === '-' && i < shown).length

  return (
    <FeatureCard
      index={2}
      className="lg:col-span-3"
      kicker="Review before merge"
      badge={
        <span className={`${pill} ${merged ? 'text-emerald-400' : ''}`}>
          {merged ? '✓ merged' : ready ? 'awaiting review' : 'agent writing…'}
        </span>
      }
      title="Nothing lands until you've read it"
      desc="Every change shows up as a diff. Leave notes, send it back, or merge when it's right."
    >
      <div ref={ref} className={`${panel} font-mono text-[11.5px]`}>
        <div className="mb-2 flex items-center justify-between text-[10.5px] text-faint">
          <span>src/cart/total.ts</span>
          <span>
            <span className="text-emerald-400">+{adds}</span> <span className="text-bad">−{dels}</span>
          </span>
        </div>
        <div className="min-h-[138px]">
          {DIFF.slice(0, shown).map((d, i) => (
            <motion.div
              key={`${run}-${i}`}
              initial={reduced ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: merged && d.t === '-' ? 0.35 : 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className={`truncate rounded px-2 py-0.5 ${
                d.t === '+' ? 'bg-emerald-400/10 text-emerald-300' : d.t === '-' ? 'bg-bad/10 text-bad' : 'text-dim'
              }`}
            >
              <span className="mr-2 select-none opacity-60">{d.t}</span>
              {d.s}
            </motion.div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <button type="button" disabled={!ready || merged} onClick={restart} className={`${pillBtn} disabled:opacity-40`}>
            Send notes
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={!ready}
            onClick={() => {
              if (merged) restart()
              else setMerged(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11.5px] font-medium text-black transition-opacity disabled:opacity-40"
          >
            {merged ? <RefreshCw className="size-3" /> : <GitMerge className="size-3" />}
            {merged ? 'Replay' : 'Merge'}
          </motion.button>
        </div>
      </div>
    </FeatureCard>
  )
}

/* --------------------------------------------------- 4 · driven browser */

const BROWSE_STEPS = [
  { verb: 'goto', cmd: 'vshu goto --url localhost:5173/login', x: 46, y: 12, note: '200 · /login' },
  { verb: 'snapshot', cmd: 'vshu snapshot', x: 72, y: 48, note: '@e1 email · @e2 password · @e3 submit' },
  { verb: 'fill', cmd: 'vshu fill --element @e1 --value dev@acme.test', x: 50, y: 24, note: 'filled @e1' },
  { verb: 'click', cmd: 'vshu click --element @e3', x: 50, y: 68, note: 'navigated → /app' },
]

function BrowserCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const reduced = useReduced()
  const [step, setStep] = useState(reduced ? BROWSE_STEPS.length - 1 : 0)
  const [manual, setManual] = useState(false)
  useAutoCycle(on && !manual && !reduced, 1900, () => setStep((s) => (s + 1) % BROWSE_STEPS.length))
  const s = BROWSE_STEPS[step]
  const loggedIn = step === 3
  const marked = step >= 1 && !loggedIn

  return (
    <FeatureCard
      index={3}
      className="lg:col-span-3"
      kicker="Built-in browser"
      badge={
        <span className={`${pill} inline-flex items-center gap-1.5`}>
          <LiveDot /> agent driving
        </span>
      }
      title="A browser the agent can actually click"
      desc="Each worktree gets its own Chromium pane. Agents read the page as element refs and act on them."
    >
      <div ref={ref} className="flex flex-col gap-2.5">
        <div className="overflow-hidden rounded-xl border border-line bg-black/70">
          <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 font-mono text-[10.5px] text-dim">
            <Lock className="size-3 text-faint" />
            <span className="truncate">localhost:5173{loggedIn ? '/app' : '/login'}</span>
          </div>
          <div className="relative h-[150px] bg-[#f3f3f2]">
            <AnimatePresence mode="wait">
              {loggedIn ? (
                <motion.div key="app" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4">
                  <div className="text-[13px] font-semibold text-neutral-900">Good morning, dev</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="h-12 rounded-md border border-neutral-200 bg-white" />
                    <div className="h-12 rounded-md border border-neutral-200 bg-white" />
                  </div>
                </motion.div>
              ) : (
                <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto flex w-[60%] flex-col gap-2 pt-4">
                  {(['@e1', '@e2'] as const).map((tag, i) => (
                    <div key={tag} className={`relative h-7 rounded border bg-white px-2 text-[11px] leading-7 text-neutral-700 ${marked ? 'border-sky-500' : 'border-neutral-300'}`}>
                      {i === 0 && step >= 2 ? 'dev@acme.test' : i === 1 && step >= 2 ? '••••••••' : ''}
                      {marked && <span className="absolute -top-2 right-1 rounded bg-sky-500 px-1 font-mono text-[8.5px] leading-3 text-white">{tag}</span>}
                    </div>
                  ))}
                  <div className={`relative h-7 rounded bg-neutral-900 text-center text-[11px] leading-7 text-white ${marked ? 'ring-2 ring-sky-500' : ''}`}>
                    Sign in
                    {marked && <span className="absolute -top-2 right-1 rounded bg-sky-500 px-1 font-mono text-[8.5px] leading-3 text-white">@e3</span>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {step === 1 && !reduced && (
              <span className="pointer-events-none absolute inset-x-0 h-8 animate-[qr-scan_1.4s_ease-in-out_infinite] bg-gradient-to-b from-sky-400/0 via-sky-400/25 to-sky-400/0" />
            )}
            <motion.div className="pointer-events-none absolute" animate={{ left: `${s.x}%`, top: `${s.y}%` }} transition={{ duration: reduced ? 0 : 0.8, ease }}>
              <MousePointer2 className="size-4 fill-black text-white drop-shadow" />
              <span className="ml-3 rounded-full bg-black px-1.5 py-0.5 font-mono text-[9.5px] text-white">codex</span>
            </motion.div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {BROWSE_STEPS.map((b, i) => (
            <button
              key={b.verb}
              type="button"
              onClick={() => {
                setManual(true)
                setStep(i)
              }}
              className={`${pillBtn} ${i === step ? 'border-white/30 text-white' : ''}`}
            >
              {i < step ? <Check className="size-3 text-emerald-400" /> : null}
              {b.verb}
            </button>
          ))}
        </div>
        <div className={`${panel} py-2 font-mono text-[11px]`}>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
              <div className="truncate text-white">
                <span className="text-faint">$ </span>
                {s.cmd}
              </div>
              <div className="truncate text-emerald-400">✓ {s.note}</div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  )
}

/* --------------------------------------------------- 5 · bots & schedule */

type BotRun = { id: number; name: string; branch: string }
const BOT_NAMES = [
  { name: 'Triage', branch: 'bot/triage' },
  { name: 'Reviewer', branch: 'bot/review' },
  { name: 'CI medic', branch: 'bot/ci-fix' },
]

function BotsCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const reduced = useReduced()
  const [runs, setRuns] = useState<BotRun[]>(() => BOT_NAMES.slice(0, 2).map((b, i) => ({ id: i, name: b.name, branch: `${b.branch}-${i + 1}` })))
  const [secs, setSecs] = useState(8)
  const [nextId, setNextId] = useState(2)
  const fire = () => {
    const b = BOT_NAMES[nextId % BOT_NAMES.length]
    setRuns((r) => [{ id: nextId, name: b.name, branch: `${b.branch}-${nextId + 1}` }, ...r].slice(0, 3))
    setNextId((n) => n + 1)
    setSecs(8)
  }
  useAutoCycle(on && !reduced, 1000, () => {
    if (secs <= 1) fire()
    else setSecs((v) => v - 1)
  })

  return (
    <FeatureCard
      index={4}
      className="lg:col-span-2"
      kicker="Bots & automations"
      badge={
        <button type="button" onClick={fire} className={pillBtn}>
          <Play className="size-3" /> Run now
        </button>
      }
      title="Agents on a schedule"
      desc="Point a bot at a cron or an event. It opens its own worktree and reports back."
    >
      <div ref={ref} className="flex flex-col gap-2.5">
        <div className={`${panel} flex items-center justify-between py-2.5`}>
          <span className="inline-flex items-center gap-2 font-mono text-[11px] text-dim">
            <CalendarClock className="size-3.5 text-accent-hi" /> 0 9 * * 1-5
          </span>
          <span className="font-mono text-[11px] text-white tabular-nums">next in 0:0{secs}</span>
        </div>
        <div className="flex min-h-[132px] flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {runs.map((r, i) => {
              const live = i === 0 && !reduced && secs > 4
              return (
                <motion.div
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease }}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white/[0.02] px-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Bot className="size-3.5 shrink-0 text-accent-hi" />
                    <span className="truncate text-[12.5px] text-white">{r.name}</span>
                    <span className="truncate font-mono text-[10px] text-faint">{r.branch}</span>
                  </span>
                  <span className={`shrink-0 font-mono text-[10.5px] ${live ? 'text-accent-hi' : 'text-emerald-400'}`}>
                    {live ? (
                      <span className="inline-flex items-center gap-1">
                        <Loader2 className="size-3 animate-spin" /> running
                      </span>
                    ) : (
                      '✓ done'
                    )}
                  </span>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  )
}

/* ------------------------------------------------ 6 · remote + phone */

const HOSTS = [
  { name: 'This PC', kind: 'local', icon: Laptop },
  { name: 'WSL · Ubuntu', kind: 'wsl', icon: Terminal },
  { name: 'build-box', kind: 'ssh', icon: Server },
  { name: 'Vshu server', kind: 'always-on', icon: Globe },
]

function RemoteCard() {
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const reduced = useReduced()
  const [host, setHost] = useState(2)
  const [state, setState] = useState<'ask' | 'approved' | 'denied'>(reduced ? 'approved' : 'ask')
  const [manual, setManual] = useState(false)
  useAutoCycle(on && !manual && !reduced, 3200, () => {
    if (state === 'ask') {
      setState('approved')
      return
    }
    setState('ask')
    setHost((h) => (h + 1) % HOSTS.length)
  })
  const decide = (d: 'approved' | 'denied') => {
    setManual(true)
    setState(d)
  }

  return (
    <FeatureCard
      index={5}
      className="lg:col-span-4"
      kicker="Remote & mobile"
      badge={
        <span className={`${pill} inline-flex items-center gap-1.5`}>
          <Wifi className="size-3" /> phone paired
        </span>
      }
      title="Walk away. Approve from your phone."
      desc="Run worktrees on this machine, in WSL, over SSH or on an always-on server. When an agent needs you, your phone asks."
    >
      <div ref={ref} className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="flex flex-col gap-1.5">
          {HOSTS.map((h, i) => {
            const Icon = h.icon
            const active = i === host
            return (
              <button
                key={h.name}
                type="button"
                onClick={() => {
                  setManual(true)
                  setHost(i)
                  setState('ask')
                }}
                className={`relative flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                  active ? 'border-white/25 text-white' : 'border-line text-dim hover:text-white'
                }`}
              >
                {active && <motion.span layoutId="lf-host" className="absolute inset-0 rounded-lg bg-white/[0.05]" transition={{ type: 'spring', stiffness: 300, damping: 30 }} />}
                <span className="relative flex items-center gap-2.5 text-[13px]">
                  <Icon className="size-3.5" /> {h.name}
                </span>
                <span className="relative inline-flex items-center gap-1.5 font-mono text-[10px] text-faint">
                  {active && <LiveDot tone="ok" />} {h.kind}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mx-auto w-[200px] rounded-[30px] border border-white/15 bg-gradient-to-b from-[#2a2c30] to-[#121316] p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]">
          <div className="relative h-[250px] overflow-hidden rounded-[24px] bg-black px-3 pt-8">
            <span className="absolute top-2 left-1/2 h-4 w-16 -translate-x-1/2 rounded-full bg-[#0b0b0c] ring-1 ring-white/10" />
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] text-faint">
              <Smartphone className="size-3" /> Vshu · {HOSTS[host].name}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${host}-${state}`}
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35, ease }}
                className="mt-3 rounded-2xl border border-line bg-white/[0.04] p-3"
              >
                {state === 'ask' ? (
                  <>
                    <div className="flex items-center gap-1.5 text-[11px] text-warn">
                      <Bell className="size-3" /> Codex needs you
                    </div>
                    <div className="mt-1.5 font-mono text-[10px] leading-snug text-dim">git push origin fix/pty-resize</div>
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => decide('denied')} className="rounded-lg border border-line py-1.5 text-[11px] text-dim hover:text-white">
                        Deny
                      </motion.button>
                      <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => decide('approved')} className="rounded-lg bg-white py-1.5 text-[11px] font-medium text-black">
                        Approve
                      </motion.button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center py-2 text-center">
                    <motion.span
                      initial={{ scale: 0.4 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 14 }}
                      className={`grid size-9 place-items-center rounded-full ${state === 'approved' ? 'bg-emerald-400/15 text-emerald-400' : 'bg-bad/15 text-bad'}`}
                    >
                      {state === 'approved' ? <Check className="size-4" /> : <X className="size-4" />}
                    </motion.span>
                    <span className="mt-2 text-[11.5px] text-white">{state === 'approved' ? 'Pushed. Agent continues.' : 'Denied. Agent paused.'}</span>
                    <button type="button" onClick={() => setState('ask')} className="mt-2 font-mono text-[10px] text-faint hover:text-white">
                      replay
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            <span className="absolute bottom-1.5 left-1/2 h-1 w-16 -translate-x-1/2 rounded-full bg-white/30" />
          </div>
        </div>
      </div>
    </FeatureCard>
  )
}

/* ------------------------------------------------------------- section */

export function LiveFeatures() {
  return (
    <section id="features" className="relative py-16 sm:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="00"
          label="Top features"
          title={
            <>
              Everything agents need, <span className="text-dim">in one window.</span>
            </>
          }
          lede="Parallel worktrees, your own agents, diff review, a browser they can drive, bots on a schedule and approvals from your phone. Every card is live: click around."
        />

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-6">
          <ParallelCard />
          <AgentsCard />
          <DiffCard />
          <BrowserCard />
          <BotsCard />
          <RemoteCard />
        </div>
      </div>
    </section>
  )
}
