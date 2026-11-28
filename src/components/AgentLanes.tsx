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
    offset: 200,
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
    ],
  },
  {
    agent: 'Codex',
    branch: 'fix/pty-resize',
    offset: 900,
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
      { t: 'wait', ms: 2600 },
      { t: 'out', text: '✓ approved from phone', tone: 'ok' },
      { t: 'cmd', text: 'git push origin fix/pty-resize' },
      { t: 'status', value: 'done' },
    ],
  },
  {
    agent: 'OpenCode',
    branch: 'chore/vite-8',
    offset: 1600,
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
    ],
  },
  {
    agent: 'Antigravity',
    branch: 'test/login-e2e',
    offset: 2300,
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
}

const MAX_LINES = 7
const EMPTY: LaneState = { lines: [], status: 'queued', add: 0, del: 0 }

/** Final state of a script, for reduced motion and first paint. */
function settle(script: Step[]): LaneState {
  const s: LaneState = { lines: [], status: 'queued', add: 0, del: 0 }
  script.forEach((step, i) => {
    if (step.t === 'status') s.status = step.value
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
  active,
  onChange,
  className,
}: {
  lane: Lane
  active: boolean
  onChange: (s: Pick<LaneState, 'status' | 'add' | 'del'>) => void
  className?: string
}) {
  const reduced = useReduced()
  const settled = useMemo(() => settle(lane.script), [lane.script])
  const [state, setState] = useState<LaneState>(() => (reduced ? settled : EMPTY))
  const idRef = useRef(0)

  useEffect(() => {
    onChange({ status: state.status, add: state.add, del: state.del })
  }, [state.status, state.add, state.del, onChange])

  useLoop(active, !reduced, async ({ sleep }) => {
    setState(EMPTY)
    let diff = { add: 0, del: 0 }
    await sleep(lane.offset)

    const push = (line: Omit<Line, 'id'>) =>
      setState((s) => ({ ...s, lines: [...s.lines, { ...line, id: ++idRef.current }].slice(-MAX_LINES) }))
    const typeLast = async (text: string, perChar: number) => {
      for (let i = 1; i <= text.length; i += 2) {
        const part = text.slice(0, i + 1)
        setState((s) => {
          const lines = s.lines.slice()
          lines[lines.length - 1] = { ...lines[lines.length - 1], text: part, typing: true }
          return { ...s, lines }
        })
        await sleep(perChar * 2)
      }
      setState((s) => {
        const lines = s.lines.slice()
        lines[lines.length - 1] = { ...lines[lines.length - 1], text, typing: false }
        return { ...s, lines }
      })
    }

    for (const step of lane.script) {
      switch (step.t) {
        case 'prompt':
          push({ kind: 'prompt', text: '' })
          await typeLast(step.text, 16)
          await sleep(500)
          break
        case 'cmd':
          push({ kind: 'cmd', text: '' })
          await typeLast(step.text, 30)
          await sleep(420)
          break
        case 'tool':
          push({ kind: 'tool', text: step.detail, label: step.label })
          await sleep(650)
          break
        case 'out':
          push({ kind: 'out', text: step.text, tone: step.tone })
          await sleep(520)
          break
        case 'status':
          setState((s) => ({ ...s, status: step.value }))
          await sleep(300)
          break
        case 'diff': {
          const from = diff
          for (let k = 1; k <= 6; k++) {
            const add = Math.round(from.add + ((step.add - from.add) * k) / 6)
            const del = Math.round(from.del + ((step.del - from.del) * k) / 6)
            setState((s) => ({ ...s, add, del }))
            await sleep(60)
          }
          diff = { add: step.add, del: step.del }
          await sleep(250)
          break
        }
        case 'wait':
          await sleep(step.ms)
          break
      }
    }
    await sleep(3200 + lane.offset / 2)
  })

  return (
    <article className={`flex min-w-0 flex-col bg-black/40 ${className ?? ''}`} aria-label={`${lane.agent} on ${lane.branch}`}>
      <div className="flex items-center gap-2.5 border-b border-line px-4 pt-3.5 pb-3">
        <AgentGlyph agent={lane.agent} className="size-[18px]" />
        <span className="truncate text-[13px] font-medium text-white">{lane.agent}</span>
        <span className="ml-auto">
          <StatusChip status={state.status} />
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
      <div className="h-[164px] overflow-hidden px-4 pt-2 pb-3 font-mono text-[11.5px]">
        <div className="flex h-full flex-col justify-end">
          {state.lines.map((line) => (
            <LaneLine key={line.id} line={line} />
          ))}
        </div>
      </div>
    </article>
  )
}

/** Hero demo: four agents working in four worktrees at once. */
export function AgentLanes() {
  const ref = useSpecular<HTMLDivElement>()
  const inView = useInView(ref, '80px')
  const [stats, setStats] = useState<Pick<LaneState, 'status' | 'add' | 'del'>[]>(() =>
    LANES.map(() => ({ status: 'queued', add: 0, del: 0 })),
  )

  const handlers = useMemo(
    () =>
      LANES.map((_, i) => (s: Pick<LaneState, 'status' | 'add' | 'del'>) =>
        setStats((prev) => {
          const p = prev[i]
          if (p.status === s.status && p.add === s.add && p.del === s.del) return prev
          const next = prev.slice()
          next[i] = s
          return next
        }),
      ),
    [],
  )
  const count = useCallback((status: Status) => stats.filter((s) => s.status === status).length, [stats])
  const add = stats.reduce((n, s) => n + s.add, 0)
  const del = stats.reduce((n, s) => n + s.del, 0)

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

      <div className="grid gap-px bg-line md:grid-cols-2 xl:grid-cols-4">
        {LANES.map((lane, i) => (
          <AgentLane
            key={lane.branch}
            lane={lane}
            active={inView}
            onChange={handlers[i]}
            className={i > 1 ? 'hidden md:flex' : ''}
          />
        ))}
      </div>

      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 font-mono text-[11px] text-faint"
        aria-live="off"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-accent" /> {count('running')} running
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-warn" /> {count('needs-you')} needs you
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-white" /> {count('done')} done
        </span>
        <span className="ml-auto tabular-nums">
          <span className="text-accent-hi">+{add}</span> <span className="text-bad/80">−{del}</span> across 4 branches
        </span>
      </div>
    </div>
  )
}
