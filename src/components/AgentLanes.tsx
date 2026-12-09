import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { AgentGlyph, StatusChip, WindowControls, type Status } from './ui'

type Tone = 'ok' | 'bad' | 'warn' | 'dim'

type Step =
  | { t: 'prompt'; text: string }
  | { t: 'tool'; label: string; detail: string }
  | { t: 'cmd'; text: string }
  | { t: 'out'; text: string; tone?: Tone }
  | { t: 'status'; value: Status }
  | { t: 'diff'; add: number; del: number }
  | { t: 'wait'; ms: number }
  | { t: 'approve'; ms: number }
  | { t: 'merge' }

interface Lane {
  agent: string
  branch: string
  offset: number
  script: Step[]
}

const LANES: Lane[] = [
  {
    agent: 'Claude Code',
    branch: 'feat/checkout-vat',
    offset: 0,
    script: [
      { t: 'prompt', text: 'Apply VAT before promo coupons' },
      { t: 'status', value: 'running' },
      { t: 'tool', label: 'Read', detail: 'src/billing/checkout.ts' },
      { t: 'tool', label: 'Edit', detail: 'src/billing/checkout.ts' },
      { t: 'diff', add: 34, del: 9 },
      { t: 'cmd', text: 'pnpm vitest run checkout' },
      { t: 'out', text: '✓ 12 passed (418ms)', tone: 'ok' },
      { t: 'tool', label: 'Write', detail: 'checkout.vat.test.ts' },
      { t: 'diff', add: 71, del: 9 },
      { t: 'cmd', text: 'git commit -m "vat before coupons"' },
      { t: 'out', text: '[feat/checkout-vat 3f9c2e1] 2 files', tone: 'dim' },
      { t: 'status', value: 'done' },
      { t: 'merge' },
    ],
  },
  {
    agent: 'Codex',
    branch: 'fix/pty-resize',
    offset: 450,
    script: [
      { t: 'prompt', text: 'Fix the resize race when splitting panes' },
      { t: 'status', value: 'running' },
      { t: 'cmd', text: 'rg -n "resize\\(" src/main/pty' },
      { t: 'out', text: 'resize-coordinator.ts:42', tone: 'dim' },
      { t: 'tool', label: 'Edit', detail: 'resize-coordinator.ts' },
      { t: 'diff', add: 28, del: 11 },
      { t: 'cmd', text: 'pnpm test pty' },
      { t: 'out', text: '✓ 14 passed', tone: 'ok' },
      { t: 'out', text: '? allow: git push origin fix/pty-resize', tone: 'warn' },
      { t: 'status', value: 'needs-you' },
      { t: 'approve', ms: 4200 },
      { t: 'cmd', text: 'git push origin fix/pty-resize' },
      { t: 'status', value: 'done' },
      { t: 'merge' },
    ],
  },
  {
    agent: 'OpenCode',
    branch: 'chore/vite-8',
    offset: 900,
    script: [
      { t: 'prompt', text: 'Upgrade Vite and fix whatever breaks' },
      { t: 'status', value: 'running' },
      { t: 'cmd', text: 'pnpm up vite@8' },
      { t: 'out', text: '+ vite 8.4.0', tone: 'dim' },
      { t: 'cmd', text: 'pnpm build' },
      { t: 'out', text: "✗ TS2307: cannot find 'vite/client'", tone: 'bad' },
      { t: 'tool', label: 'Edit', detail: 'tsconfig.app.json' },
      { t: 'diff', add: 3, del: 2 },
      { t: 'cmd', text: 'pnpm build' },
      { t: 'out', text: '✓ built in 1.9s', tone: 'ok' },
      { t: 'status', value: 'done' },
      { t: 'merge' },
    ],
  },
  {
    agent: 'Antigravity',
    branch: 'test/login-e2e',
    offset: 1350,
    script: [
      { t: 'prompt', text: 'Walk the login flow in the browser' },
      { t: 'status', value: 'running' },
      { t: 'cmd', text: 'vshu goto --url localhost:5173/login' },
      { t: 'out', text: '✓ loaded · 200', tone: 'ok' },
      { t: 'cmd', text: 'vshu snapshot --json' },
      { t: 'out', text: '@e1 email · @e2 password · @e3 submit', tone: 'dim' },
      { t: 'cmd', text: 'vshu click --element @e3' },
      { t: 'out', text: '✓ navigated → /app', tone: 'ok' },
      { t: 'tool', label: 'Write', detail: 'e2e/login.spec.ts' },
      { t: 'diff', add: 41, del: 0 },
      { t: 'status', value: 'done' },
      { t: 'merge' },
    ],
  },
]

interface Line {
  id: number
  kind: 'prompt' | 'tool' | 'cmd' | 'out'
  text: string
  label?: string
  tone?: Tone
  typing?: boolean
}

interface LaneState {
  lines: Line[]
  status: Status
  add: number
  del: number
  /** 0..1 through the script */
  progress: number
  tokens: number
  merged: boolean
}

type LaneStat = Pick<LaneState, 'status' | 'add' | 'del' | 'progress' | 'tokens' | 'merged'>

const MAX_LINES = 7
const EMPTY: LaneState = { lines: [], status: 'queued', add: 0, del: 0, progress: 0, tokens: 0, merged: false }
/** rough blended $/token so the counter feels real */
const COST_PER_TOKEN = 0.0000042

function fmtTokens(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

/** Final state of a script, for reduced motion and first paint. */
function settle(script: Step[]): LaneState {
  const s: LaneState = { ...EMPTY, lines: [], progress: 1, tokens: script.length * 1830 }
  script.forEach((step, i) => {
    if (step.t === 'status') s.status = step.value
    else if (step.t === 'merge') s.merged = true
    else if (step.t === 'diff') {
      s.add = step.add
      s.del = step.del
    } else if (step.t === 'prompt' || step.t === 'cmd') s.lines.push({ id: i, kind: step.t, text: step.text })
    else if (step.t === 'tool') s.lines.push({ id: i, kind: 'tool', text: step.detail, label: step.label })
    else if (step.t === 'out') s.lines.push({ id: i, kind: 'out', text: step.text, tone: step.tone })
  })
  s.lines = s.lines.slice(-MAX_LINES)
  return s
}

const TONE: Record<Tone, string> = {
  ok: 'text-accent-hi',
  bad: 'text-bad',
  warn: 'text-warn',
  dim: 'text-faint',
}

function LaneLine({ line }: { line: Line }) {
  return (
    <div className="line-in flex h-5 items-center gap-2 overflow-hidden whitespace-nowrap">
      {line.kind === 'prompt' && (
        <>
          <span className="text-accent">›</span>
          <span className="truncate font-sans text-[12.5px] text-white">{line.text}</span>
        </>
      )}
      {line.kind === 'tool' && (
        <>
          <span className="w-10 shrink-0 rounded-[4px] border border-line px-1 text-center text-[10px] text-dim">
            {line.label}
          </span>
          <span className="truncate text-fg">{line.text}</span>
        </>
      )}
      {line.kind === 'cmd' && (
        <>
          <span className="text-faint">$</span>
          <span className="truncate text-fg">{line.text}</span>
        </>
      )}
      {line.kind === 'out' && <span className={`truncate ${TONE[line.tone ?? 'dim']}`}>{line.text}</span>}
      {line.typing && <span className="-ml-1 h-3.5 w-[7px] shrink-0 animate-blink bg-accent-hi" />}
    </div>
  )
}

function AgentLane({
  lane,
  index,
  active,
  focused,
  dimmed,
  onFocus,
  onChange,
  onActivity,
  className,
}: {
  lane: Lane
  index: number
  active: boolean
  focused: boolean
  dimmed: boolean
  onFocus: (i: number) => void
  onChange: (i: number, s: LaneStat) => void
  onActivity: () => void
  className?: string
}) {
  const reduced = useReduced()
  const settled = useMemo(() => settle(lane.script), [lane.script])
  const [state, setState] = useState<LaneState>(() => (reduced ? settled : EMPTY))
  const idRef = useRef(0)
  const approvedRef = useRef(false)

  useEffect(() => {
    onChange(index, {
      status: state.status,
      add: state.add,
      del: state.del,
      progress: state.progress,
      tokens: state.tokens,
      merged: state.merged,
    })
  }, [index, state.status, state.add, state.del, state.progress, state.tokens, state.merged, onChange])

  const approve = () => {
    approvedRef.current = true
  }

  useLoop(active, !reduced, async ({ sleep }) => {
    approvedRef.current = false
    setState(EMPTY)
    let diff = { add: 0, del: 0 }
    await sleep(lane.offset)

    const total = lane.script.length
    const push = (line: Omit<Line, 'id'>) => {
      onActivity()
      setState((s) => ({ ...s, lines: [...s.lines, { ...line, id: ++idRef.current }].slice(-MAX_LINES) }))
    }
    const burn = (n: number) => setState((s) => ({ ...s, tokens: s.tokens + n }))
    const typeLast = async (text: string, perChar: number) => {
      for (let i = 1; i <= text.length; i += 2) {
        const part = text.slice(0, i + 1)
        setState((s) => {
          const lines = s.lines.slice()
          lines[lines.length - 1] = { ...lines[lines.length - 1], text: part, typing: true }
          return { ...s, lines, tokens: s.tokens + 23 }
        })
        await sleep(perChar * 2)
      }
      setState((s) => {
        const lines = s.lines.slice()
        lines[lines.length - 1] = { ...lines[lines.length - 1], text, typing: false }
        return { ...s, lines }
      })
    }

    for (let idx = 0; idx < total; idx++) {
      const step = lane.script[idx]
      switch (step.t) {
        case 'prompt':
          push({ kind: 'prompt', text: '' })
          await typeLast(step.text, 16)
          await sleep(400)
          break
        case 'cmd':
          push({ kind: 'cmd', text: '' })
          await typeLast(step.text, 26)
          await sleep(380)
          break
        case 'tool':
          push({ kind: 'tool', text: step.detail, label: step.label })
          burn(1400 + ((idx * 377) % 900))
          await sleep(600)
          break
        case 'out':
          push({ kind: 'out', text: step.text, tone: step.tone })
          burn(300 + ((idx * 131) % 400))
          await sleep(480)
          break
        case 'status':
          setState((s) => ({ ...s, status: step.value }))
          await sleep(260)
          break
        case 'diff': {
          const from = diff
          for (let k = 1; k <= 8; k++) {
            const add = Math.round(from.add + ((step.add - from.add) * k) / 8)
            const del = Math.round(from.del + ((step.del - from.del) * k) / 8)
            setState((s) => ({ ...s, add, del, tokens: s.tokens + 90 }))
            await sleep(50)
          }
          diff = { add: step.add, del: step.del }
          await sleep(220)
          break
        }
        case 'wait':
          await sleep(step.ms)
          break
        case 'approve': {
          // wait for the visitor to click Approve, or get approved "from the phone" after a while
          let waited = 0
          while (!approvedRef.current && waited < step.ms) {
            await sleep(150)
            waited += 150
          }
          push({ kind: 'out', text: approvedRef.current ? '✓ approved by you' : '✓ approved from phone', tone: 'ok' })
          setState((s) => ({ ...s, status: 'running' }))
          await sleep(350)
          break
        }
        case 'merge':
          await sleep(500)
          push({ kind: 'out', text: `⇢ merged ${lane.branch} → main`, tone: 'ok' })
          setState((s) => ({ ...s, merged: true }))
          break
      }
      setState((s) => ({ ...s, progress: (idx + 1) / total }))
    }
    await sleep(4200 + lane.offset / 2)
  })

  const running = state.status === 'running'
  const cost = state.tokens * COST_PER_TOKEN

  return (
    <article
      role="button"
      tabIndex={0}
      aria-pressed={focused}
      onClick={() => onFocus(index)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onFocus(index)
        }
      }}
      className={`group relative flex min-w-0 cursor-pointer flex-col overflow-hidden bg-black/40 transition-[opacity,background-color] duration-500 outline-none hover:bg-white/[0.02] focus-visible:bg-white/[0.03] ${
        dimmed ? 'opacity-45' : 'opacity-100'
      } ${className ?? ''}`}
      aria-label={`${lane.agent} on ${lane.branch}`}
    >
      {/* focus ring / needs-you outline */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 border transition-colors duration-300 ${
          focused ? 'border-accent/50' : state.status === 'needs-you' ? 'border-warn/30' : 'border-transparent'
        }`}
      />
      {running && !reduced && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
          <span className="absolute inset-y-0 w-1/3 animate-[edge-run_2.6s_linear_infinite] bg-gradient-to-r from-transparent via-accent-hi to-transparent" />
        </span>
      )}
      {/* merged sweep */}
      <AnimatePresence>
        {state.merged && !reduced && (
          <motion.span
            key="sweep"
            aria-hidden="true"
            initial={{ x: '-110%' }}
            animate={{ x: '110%' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-transparent via-white/[0.09] to-transparent"
          />
        )}
      </AnimatePresence>

      <div className="flex items-center gap-2.5 border-b border-line px-4 pt-3.5 pb-3">
        <AgentGlyph agent={lane.agent} className="size-[18px]" />
        <span className="truncate text-[13px] font-medium text-white">{lane.agent}</span>
        <span className="ml-auto flex items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={state.merged ? 'merged' : state.status}
              initial={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
              transition={{ duration: 0.3 }}
              className="inline-flex"
            >
              {state.merged ? (
                <span className="inline-flex h-5 items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2 font-mono text-[10px] tracking-wide text-accent-hi">
                  <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3 8.5l3 3 7-7" />
                  </svg>
                  merged
                </span>
              ) : (
                <StatusChip status={state.status} />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      <div className="flex items-center gap-2 px-4 pt-2.5 font-mono text-[11px] text-faint">
        <svg viewBox="0 0 16 16" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <circle cx="4" cy="3.5" r="1.6" />
          <circle cx="4" cy="12.5" r="1.6" />
          <circle cx="12" cy="5" r="1.6" />
          <path d="M4 5.1v5.8M12 6.6c0 3-3.2 3.1-6.6 4.6" />
        </svg>
        <span className="truncate">{lane.branch}</span>
        <span className="ml-auto shrink-0 tabular-nums">
          <span className="text-accent-hi">+{state.add}</span> <span className="text-bad/80">−{state.del}</span>
        </span>
      </div>

      {/* progress */}
      <div className="px-4 pt-2.5">
        <div className="relative h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className={`absolute inset-y-0 left-0 rounded-full ${
              state.status === 'needs-you' ? 'bg-warn/80' : state.merged ? 'bg-white/70' : 'bg-accent'
            }`}
            initial={false}
            animate={{ width: `${Math.round(state.progress * 100)}%` }}
            transition={{ duration: reduced ? 0 : 0.5, ease: 'easeOut' }}
          />
          {running && !reduced && (
            <div className="absolute inset-0 animate-[bar-shine_1.8s_linear_infinite] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.45),transparent)] bg-[length:40%_100%] bg-no-repeat" />
          )}
        </div>
      </div>

      <div
        className={`overflow-hidden px-4 pt-2 pb-2 font-mono text-[11.5px] transition-[height] duration-500 ease-out ${
          focused ? 'h-[236px]' : 'h-[164px]'
        }`}
      >
        <div className="flex h-full flex-col justify-end">
          {state.lines.map((line) => (
            <LaneLine key={line.id} line={line} />
          ))}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {state.status === 'needs-you' && (
          <motion.div
            key="approve"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 pb-2.5">
              <span className="truncate font-mono text-[10.5px] text-warn">git push needs approval</span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={(e) => {
                  e.stopPropagation()
                  approve()
                }}
                className="ml-auto shrink-0 rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-black transition-colors hover:bg-accent-hi"
              >
                Approve
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-auto flex items-center gap-3 border-t border-line/70 px-4 py-2 font-mono text-[10.5px] text-faint tabular-nums">
        <span>{fmtTokens(state.tokens)} tok</span>
        <span>${cost.toFixed(3)}</span>
        <span className="ml-auto">{Math.round(state.progress * 100)}%</span>
      </div>
    </article>
  )
}

/** Fan-out connectors from the orchestrator to each lane; a dot travels down every live lane. */
function Connectors({ stats, reduced }: { stats: LaneStat[]; reduced: boolean }) {
  const n = stats.length
  return (
    <svg viewBox="0 0 400 36" preserveAspectRatio="none" className="hidden h-9 w-full xl:block" aria-hidden="true">
      {stats.map((s, i) => {
        const x = ((i + 0.5) / n) * 400
        const d = `M200 0 C200 20 ${x} 14 ${x} 36`
        const live = s.status === 'running' || s.status === 'needs-you'
        const color = s.status === 'needs-you' ? '#e8b45a' : '#c9d6ee'
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            {live && (
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeOpacity="0.55"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
                strokeDasharray="3 5"
                className={reduced ? '' : 'animate-[al-dash_0.9s_linear_infinite]'}
              />
            )}
            {live && !reduced && (
              <circle r="2.2" fill={color}>
                <animateMotion dur={`${1.4 + i * 0.15}s`} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function Spark({ data }: { data: number[] }) {
  const max = Math.max(4, ...data)
  return (
    <div className="flex h-4 items-end gap-[2px]" aria-hidden="true">
      {data.map((v, i) => (
        <span
          key={i}
          className="w-[3px] rounded-[1px] bg-accent/70 transition-[height] duration-300"
          style={{ height: `${Math.max(8, (v / max) * 100)}%`, opacity: 0.35 + (i / data.length) * 0.65 }}
        />
      ))}
    </div>
  )
}

function Count({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '-100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

const SPARK_LEN = 28
const INITIAL_STATS: LaneStat[] = LANES.map(() => ({
  status: 'queued',
  add: 0,
  del: 0,
  progress: 0,
  tokens: 0,
  merged: false,
}))

/** Hero demo: an orchestrator fanning one goal out to four agents in four worktrees. */
export function AgentLanes() {
  const ref = useSpecular<HTMLDivElement>()
  const inView = useInView(ref, '80px')
  const reduced = useReduced()
  const [stats, setStats] = useState<LaneStat[]>(INITIAL_STATS)
  const [focus, setFocus] = useState<number | null>(null)
  const [spark, setSpark] = useState<number[]>(() =>
    Array.from({ length: SPARK_LEN }, (_, i) => (reduced ? 2 + ((i * 7) % 5) : 0)),
  )
  const tickRef = useRef(0)

  const onChange = useCallback((i: number, s: LaneStat) => {
    setStats((prev) => {
      const p = prev[i]
      if (
        p.status === s.status &&
        p.add === s.add &&
        p.del === s.del &&
        p.progress === s.progress &&
        p.tokens === s.tokens &&
        p.merged === s.merged
      )
        return prev
      const next = prev.slice()
      next[i] = s
      return next
    })
  }, [])
  const onActivity = useCallback(() => {
    tickRef.current += 1
  }, [])
  const onFocus = useCallback((i: number) => setFocus((f) => (f === i ? null : i)), [])

  // roll the activity sparkline while visible
  useEffect(() => {
    if (!inView || reduced) return
    const id = window.setInterval(() => {
      const v = tickRef.current
      tickRef.current = 0
      setSpark((prev) => [...prev.slice(1), v])
    }, 600)
    return () => window.clearInterval(id)
  }, [inView, reduced])

  const count = (status: Status) => stats.filter((s) => s.status === status && !s.merged).length
  const merged = stats.filter((s) => s.merged).length
  const add = stats.reduce((n, s) => n + s.add, 0)
  const del = stats.reduce((n, s) => n + s.del, 0)
  const tokens = stats.reduce((n, s) => n + s.tokens, 0)
  const overall = stats.reduce((n, s) => n + s.progress, 0) / stats.length
  const anyLive = stats.some((s) => s.status === 'running' || s.status === 'needs-you')

  return (
    <div ref={ref} className="glass overflow-hidden">
      <div className="flex h-11 items-center gap-3 border-b border-line px-4">
        <img src="/assets/vshu-mark.webp" alt="" className="size-5 rounded" width={20} height={20} />
        <span className="text-[13px] text-fg">acme-web</span>
        <span className="hidden font-mono text-[11px] text-faint sm:inline">4 worktrees · local</span>
        <div className="ml-auto">
          <WindowControls />
        </div>
      </div>

      {/* orchestrator */}
      <div className="relative border-b border-line px-4 pt-3">
        <div className="mx-auto flex max-w-[560px] min-w-0 items-center gap-3 rounded-xl border border-line bg-white/[0.03] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <span className="relative flex size-6 shrink-0 items-center justify-center rounded-lg border border-line bg-black/60">
            {anyLive && !reduced && <span className="absolute inset-0 animate-ping rounded-lg border border-accent/40" />}
            <svg viewBox="0 0 16 16" className="size-3.5 text-accent-hi" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="8" cy="3" r="1.6" />
              <circle cx="3" cy="13" r="1.6" />
              <circle cx="13" cy="13" r="1.6" />
              <path d="M8 4.6v3M8 7.6L3.8 11.6M8 7.6l4.2 4" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
              orchestrator
              <span
                className={`size-1.5 rounded-full ${
                  anyLive ? 'animate-pulse-dot bg-accent' : merged === stats.length ? 'bg-white' : 'bg-faint'
                }`}
              />
            </div>
            <div className="truncate text-[12.5px] text-white">Ship release 2.3 → split into 4 worktrees</div>
          </div>
          <div className="hidden shrink-0 text-right font-mono text-[10.5px] text-faint sm:block">
            <div className="text-fg tabular-nums">{Math.round(overall * 100)}%</div>
            <div>{merged}/4 merged</div>
          </div>
        </div>
        <Connectors stats={stats} reduced={reduced} />
        <div className="h-3 xl:hidden" />
      </div>

      <div className="grid gap-px bg-line md:grid-cols-2 xl:grid-cols-4">
        {LANES.map((lane, i) => (
          <AgentLane
            key={lane.branch}
            lane={lane}
            index={i}
            active={inView}
            focused={focus === i}
            dimmed={focus !== null && focus !== i}
            onFocus={onFocus}
            onChange={onChange}
            onActivity={onActivity}
            className={i > 1 ? 'hidden md:flex' : ''}
          />
        ))}
      </div>

      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line px-4 py-2.5 font-mono text-[11px] text-faint"
        aria-live="off"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" /> <Count value={count('running')} /> running
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-warn" /> <Count value={count('needs-you')} /> needs you
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-white" /> <Count value={merged} /> merged
        </span>
        <span className="hidden items-center gap-2 sm:flex">
          <Spark data={spark} />
          <span className="tabular-nums">{fmtTokens(tokens)} tok</span>
        </span>
        <span className="ml-auto tabular-nums">
          <span className="text-accent-hi">+{add}</span> <span className="text-bad/80">−{del}</span> across 4 branches
        </span>
      </div>
    </div>
  )
}
