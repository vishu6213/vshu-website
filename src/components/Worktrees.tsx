import { Check, GitBranch, MessageSquarePlus, Play, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { AgentGlyph, Reveal, SectionHead } from './ui'

const W = 640
const H = 250
const MAIN_Y = 214

interface Branch {
  key: string
  agent: string
  name: string
  y: number
  fork: number
  end: number
  merge: number
  commits: number[]
  forkAt: number
  mergeAt: number
}

const BRANCHES: Branch[] = [
  { key: 'a', agent: 'Claude Code', name: 'feat/checkout-vat', y: 42, fork: 40, end: 440, merge: 492, commits: [190, 330], forkAt: 1, mergeAt: 9 },
  { key: 'b', agent: 'Codex', name: 'fix/pty-resize', y: 98, fork: 100, end: 330, merge: 382, commits: [215, 272], forkAt: 2, mergeAt: 8 },
  { key: 'c', agent: 'OpenCode', name: 'chore/vite-8', y: 154, fork: 160, end: 540, merge: 594, commits: [282, 420], forkAt: 3, mergeAt: 10 },
]

const INFO: Record<string, { path: string; files: string; log: string[] }> = {
  a: { path: '.vshu/worktrees/checkout-vat', files: '4 files · +128 −12', log: ['add vatRate() to pricing', 'render VAT line in summary'] },
  b: { path: '.vshu/worktrees/pty-resize', files: '1 file · +3 −1', log: ['coalesce resize bursts', 'guard zero-width panes'] },
  c: { path: '.vshu/worktrees/vite-8', files: '6 files · +41 −57', log: ['bump vite to 8', 'drop legacy plugin config'] },
}

// phase → how long to hold it (ms). -1 is the fade-out between loops.
const PHASES = [900, 900, 900, 900, 1400, 2000, 2200, 1500, 1600, 1300, 1300, 2800]
const FINAL = PHASES.length - 1

const forkPath = (b: Branch) =>
  `M ${b.fork} ${MAIN_Y} C ${b.fork + 26} ${MAIN_Y}, ${b.fork + 14} ${b.y}, ${b.fork + 44} ${b.y} L ${b.end} ${b.y}`
const mergePath = (b: Branch) =>
  `M ${b.end} ${b.y} C ${b.end + 30} ${b.y}, ${b.merge - 30} ${MAIN_Y}, ${b.merge} ${MAIN_Y}`

function branchState(b: Branch, phase: number) {
  if (phase < b.forkAt) return { label: 'queued', tone: 'text-faint', dot: 'bg-white/30' }
  if (phase >= b.mergeAt) return { label: 'merged', tone: 'text-white', dot: 'bg-white' }
  if (b.key === 'b' && phase >= 5) {
    if (phase === 7) return { label: 'revising', tone: 'text-accent-hi', dot: 'bg-accent animate-pulse-dot' }
    return { label: 'in review', tone: 'text-warn', dot: 'bg-warn animate-pulse-dot' }
  }
  return { label: 'running', tone: 'text-accent-hi', dot: 'bg-accent animate-pulse-dot' }
}

function Graph({
  phase,
  selected,
  onSelect,
  reduced,
}: {
  phase: number
  selected: string | null
  onSelect: (k: string | null) => void
  reduced: boolean
}) {
  const shown = phase >= 0
  const sel = BRANCHES.find((b) => b.key === selected)
  const selState = sel ? branchState(sel, phase) : null
  return (
    <div className={`relative pt-4 sm:pt-0 transition-opacity duration-500 ${shown ? 'opacity-100' : 'opacity-0'}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label="Three agent branches fork from main, get reviewed, and merge back.">
        <line x1="8" y1={MAIN_Y} x2={W - 8} y2={MAIN_Y} stroke="rgba(255,255,255,0.32)" strokeWidth="1.5" />
        {!reduced && shown && (
          <circle r="2" fill="#dbe5f4" opacity="0.8">
            <animateMotion dur="5s" repeatCount="indefinite" path={`M 8 ${MAIN_Y} L ${W - 8} ${MAIN_Y}`} />
          </circle>
        )}
        {[22, 64].map((x) => (
          <circle key={x} cx={x} cy={MAIN_Y} r="3.5" fill="#000" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        ))}
        {BRANCHES.map((b, bi) => {
          const forked = phase >= b.forkAt
          const merged = phase >= b.mergeAt
          const extra = b.key === 'b' && phase >= 7
          const dim = selected !== null && selected !== b.key
          const running = forked && !merged && !reduced
          const dur = `${2.6 + bi * 0.5}s`
          return (
            <g
              key={b.key}
              className="cursor-pointer"
              style={{ opacity: dim ? 0.28 : 1, transition: 'opacity 400ms' }}
              onClick={() => onSelect(selected === b.key ? null : b.key)}
            >
              <path d={forkPath(b)} fill="none" stroke="transparent" strokeWidth="18" />
              <path
                d={forkPath(b)}
                pathLength={1}
                fill="none"
                stroke="#a9bfdf"
                strokeOpacity={merged ? 0.45 : 0.85}
                strokeWidth={selected === b.key ? 2.6 : 1.5}
                strokeDasharray="1"
                strokeDashoffset={forked ? 0 : 1}
                style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.7,.2,1), stroke-opacity 600ms, stroke-width 300ms' }}
              />
              <path
                d={mergePath(b)}
                pathLength={1}
                fill="none"
                stroke="#dbe5f4"
                strokeOpacity="0.7"
                strokeWidth="1.5"
                strokeDasharray="1"
                strokeDashoffset={merged ? 0 : 1}
                style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(.2,.7,.2,1)' }}
              />
              {[...b.commits, ...(b.key === 'b' ? [312] : [])].map((x, i) => {
                const on = i < 2 ? phase >= 4 : extra
                return (
                  <circle
                    key={x}
                    cx={x}
                    cy={b.y}
                    r="4"
                    fill={i === 2 ? '#dbe5f4' : '#000'}
                    stroke="#dbe5f4"
                    strokeWidth="1.5"
                    style={{
                      transformBox: 'fill-box',
                      transformOrigin: 'center',
                      transform: `scale(${on ? 1 : 0})`,
                      transition: `transform 400ms cubic-bezier(.3,1.6,.5,1) ${i * 120}ms`,
                    }}
                  />
                )
              })}
              {running && (
                <>
                  <circle r="7" fill="#a9bfdf" opacity="0.16">
                    <animateMotion dur={dur} repeatCount="indefinite" path={forkPath(b)} />
                  </circle>
                  <circle r="2.4" fill="#fff">
                    <animateMotion dur={dur} repeatCount="indefinite" path={forkPath(b)} />
                  </circle>
                </>
              )}
              {merged && !reduced && (
                <circle r="3" fill="#fff">
                  <animateMotion dur="0.9s" repeatCount="1" fill="freeze" path={mergePath(b)} />
                </circle>
              )}
              <circle
                cx={b.merge}
                cy={MAIN_Y}
                r="5"
                fill="#fff"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  transform: `scale(${merged ? 1 : 0})`,
                  transition: 'transform 400ms cubic-bezier(.3,1.6,.5,1) 600ms',
                }}
              />
            </g>
          )
        })}
      </svg>

      <span
        className="absolute font-mono text-[10.5px] text-faint"
        style={{ left: `${(8 / W) * 100}%`, top: `${((MAIN_Y + 12) / H) * 100}%` }}
      >
        main
      </span>

      {BRANCHES.map((b) => {
        const s = branchState(b, phase)
        const isSel = selected === b.key
        return (
          <button
            type="button"
            key={b.key}
            onClick={() => onSelect(isSel ? null : b.key)}
            aria-pressed={isSel}
            className={`absolute flex -translate-y-[135%] items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap transition-[opacity,transform,background-color] duration-500 hover:bg-white/[0.07] sm:gap-1.5 sm:text-[10.5px] ${
              phase >= b.forkAt ? '' : 'pointer-events-none translate-x-2 opacity-0'
            } ${isSel ? 'bg-white/[0.08] ring-1 ring-line-strong' : ''} ${
              selected !== null && !isSel && phase >= b.forkAt ? 'opacity-40' : ''
            }`}
            style={{ left: `${((b.fork + 40) / W) * 100}%`, top: `${(b.y / H) * 100}%` }}
          >
            <AgentGlyph agent={b.agent} className="size-3 sm:size-3.5" />
            <span className="text-fg">{b.name}</span>
            <span className={`hidden items-center gap-1 sm:inline-flex ${s.tone}`}>
              <span className={`size-1.5 rounded-full ${s.dot}`} />
              {s.label}
            </span>
          </button>
        )
      })}

      <div className="mt-4 min-h-[96px] sm:mt-5">
        {sel && selState ? (
          <div key={sel.key} className="line-in rounded-xl border border-line-strong bg-white/[0.03] p-3.5 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <AgentGlyph agent={sel.agent} className="size-3.5" />
              <span className="truncate text-white">{sel.name}</span>
              <span className={`inline-flex shrink-0 items-center gap-1 ${selState.tone}`}>
                <span className={`size-1.5 rounded-full ${selState.dot}`} />
                {selState.label}
              </span>
              <button
                type="button"
                onClick={() => onSelect(null)}
                className="ml-auto grid size-6 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close branch details"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 grid gap-1 text-faint sm:grid-cols-2">
              <span className="truncate">
                <GitBranch className="mr-1 inline size-3" />
                {INFO[sel.key].path}
              </span>
              <span className="sm:text-right">{INFO[sel.key].files}</span>
            </div>
            <ul className="mt-2 space-y-0.5 text-dim">
              {INFO[sel.key].log.map((l, i) => (
                <li key={l} className="line-in truncate" style={{ animationDelay: `${i * 80}ms` }}>
                  <span className="text-accent-hi">●</span> {l}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex h-[96px] items-center justify-center rounded-xl border border-dashed border-line font-mono text-[11px] text-faint">
            click a branch to inspect its worktree
          </div>
        )}
      </div>
    </div>
  )
}

const DIFF = [
  { n: '41', t: ' ', code: 'export function applyPaneGeometry(id, dims) {' },
  { n: '42', t: '-', code: '  pty.resize(dims.cols, dims.rows)' },
  { n: '42', t: '+', code: '  if (dims.cols < 2) return', revised: '  if (dims.cols < 2 || dims.rows < 1) return' },
  { n: '43', t: '+', code: '  return resizeQueue.coalesce(id, () =>' },
  { n: '44', t: '+', code: '    pty.resize(dims.cols, dims.rows))' },
  { n: '45', t: ' ', code: '}' },
]

const NOTE_PRESETS = ['rename to scheduleResize?', 'add a test for this', 'log when we coalesce', 'nice, keep this']

function DiffReview({
  phase,
  notes,
  committed,
  onLineClick,
  onAction,
}: {
  phase: number
  notes: Record<number, string>
  committed: boolean
  onLineClick: (i: number) => void
  onAction: (i: number) => void
}) {
  const ref = useSpecular<HTMLDivElement>()
  const open = phase >= 5
  const noted = phase >= 6
  const revised = phase >= 7
  const merged = phase >= 8
  const action = phase === 6 ? 0 : phase === 7 ? 1 : phase >= 8 ? 2 : -1
  const userCount = Object.keys(notes).length

  return (
    <div ref={ref} className="glass flex h-full flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 font-mono text-[11px]">
        <span className="text-faint">diff</span>
        <span className="truncate text-fg">src/main/pty/resize-coordinator.ts</span>
        <span className="ml-auto shrink-0 tabular-nums">
          <span className="text-accent-hi">+3</span> <span className="text-bad/80">−1</span>
        </span>
      </div>

      <div className="relative min-h-[236px] flex-1 py-2 font-mono text-[11.5px] leading-[22px]">
        {!open && (
          <div className="absolute inset-0 grid place-items-center px-6 text-center text-faint">
            <div>
              <div className="mx-auto mb-3 h-px w-16 overflow-hidden bg-line-strong">
                <div className="h-full w-1/2 animate-[shimmer_1.6s_linear_infinite] bg-white/60" />
              </div>
              waiting for a branch to finish…
              <button
                type="button"
                onClick={() => onAction(-1)}
                className="mt-3 block w-full text-[10.5px] text-accent-hi transition-colors hover:text-white"
              >
                open fix/pty-resize now →
              </button>
            </div>
          </div>
        )}
        {open &&
          DIFF.map((l, i) => {
            const isNoteLine = l.revised !== undefined
            const code = isNoteLine && revised ? l.revised : l.code
            return (
              <div key={i} className="line-in" style={{ animationDelay: `${i * 70}ms` }}>
                <button
                  type="button"
                  onClick={() => onLineClick(i)}
                  title="Click to pin a note on this line"
                  className={`group flex w-full gap-3 px-4 text-left whitespace-pre transition-colors hover:bg-white/[0.06] ${
                    l.t === '+' ? 'bg-accent/[0.07]' : l.t === '-' ? 'bg-bad/[0.07]' : ''
                  } ${isNoteLine && revised ? 'bg-accent/[0.16]' : ''} ${notes[i] ? 'shadow-[inset_2px_0_0_#dbe5f4]' : ''}`}
                >
                  <span className="relative w-5 shrink-0 text-right text-faint">
                    <span className="transition-opacity group-hover:opacity-0">{l.n}</span>
                    <MessageSquarePlus className="absolute top-1/2 right-0 size-3.5 -translate-y-1/2 text-accent-hi opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className={l.t === '+' ? 'text-accent-hi' : l.t === '-' ? 'text-bad' : 'text-faint'}>{l.t}</span>
                  <span className={`truncate ${l.t === ' ' ? 'text-dim' : 'text-fg'}`}>{code}</span>
                </button>
                {isNoteLine && noted && (
                  <div className="line-in mx-4 my-1.5 rounded-lg border border-line-strong bg-steel px-3 py-2 font-sans text-[12.5px] leading-snug">
                    <span className="font-medium text-white">You</span>
                    <span className="text-dim"> · also bail when rows &lt; 1</span>
                    <div className="mt-1 font-mono text-[10.5px] text-faint">
                      {revised ? '→ sent to codex · revised in 1 commit' : 'line note · 1 of 1'}
                    </div>
                  </div>
                )}
                {notes[i] && (
                  <div className="line-in mx-4 my-1.5 rounded-lg border border-accent/40 bg-accent/[0.08] px-3 py-2 font-sans text-[12.5px] leading-snug">
                    <span className="font-medium text-white">You</span>
                    <span className="text-dim"> · {notes[i]}</span>
                    <div className="mt-1 font-mono text-[10.5px] text-faint">
                      {revised ? '→ sent with the batch' : 'pending · click the line again to remove'}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line p-3">
        {['Send notes to agent', committed ? 'Committed' : 'Commit', merged ? 'Merged' : 'Merge'].map((label, i) => (
          <button
            type="button"
            key={i}
            onClick={() => onAction(i)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-[color,background-color,border-color,transform] duration-300 active:scale-95 ${
              action === i ? 'border-white bg-white text-black' : 'border-line text-dim hover:border-line-strong hover:text-white'
            }`}
          >
            {((i === 2 && merged) || (i === 1 && committed)) && <Check className="size-3.5" />}
            {label}
            {i === 0 && userCount > 0 && (
              <span className="rounded-full bg-accent px-1.5 text-[10px] leading-4 text-black">{userCount}</span>
            )}
          </button>
        ))}
        <span className="ml-auto hidden font-mono text-[10px] text-faint xl:block">click a line to note it</span>
      </div>
    </div>
  )
}

const YAML: [string, string][] = [
  ['scripts', 'text-accent-hi'],
  [':\n  ', 'text-fg'],
  ['setup', 'text-accent-hi'],
  [': |\n    cp ../.env.local .env.local\n    pnpm install --frozen-lockfile\n  ', 'text-fg'],
  ['run', 'text-accent-hi'],
  [': pnpm dev', 'text-fg'],
]
const YAML_LEN = YAML.reduce((n, [t]) => n + t.length, 0)
const YAML_OFFSETS = YAML.map((_, i) => YAML.slice(0, i).reduce((n, [t]) => n + t.length, 0))
const RUN_OUT: [string, string][] = [
  ['$ vshu worktree new fix/pty-resize', 'text-white'],
  ['  ✓ worktree  .vshu/worktrees/pty-resize', 'text-dim'],
  ['  ▸ setup     cp ../.env.local .env.local', 'text-dim'],
  ['  ▸ setup     pnpm install --frozen-lockfile', 'text-dim'],
  ['    Packages: +812 · done in 4.2s', 'text-faint'],
  ['  ● ready     codex is working in its own checkout', 'text-accent-hi'],
]

function YamlCard({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const [typed, setTyped] = useState(reduced ? YAML_LEN : 0)
  const [out, setOut] = useState(reduced ? RUN_OUT.length : 0)
  const [run, setRun] = useState(0)

  useLoop(inView, !reduced, async ({ sleep }) => {
    setTyped(0)
    setOut(0)
    for (let n = 0; n < YAML_LEN; n += 2) {
      setTyped(n)
      await sleep(30)
    }
    setTyped(YAML_LEN)
    await sleep(500)
    for (let k = 1; k <= RUN_OUT.length; k++) {
      setOut(k)
      await sleep(k === 4 ? 1100 : 450)
    }
    await sleep(4200)
  })

  const done = typed >= YAML_LEN
  return (
    <div ref={ref} className="glass flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 font-mono text-[11px] text-faint">
        <span className="shrink-0">vshu.yaml</span>
        <span className="truncate">runs on every new worktree</span>
        <button
          type="button"
          onClick={() => {
            setTyped(YAML_LEN)
            setOut(RUN_OUT.length)
            setRun((r) => r + 1)
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-dim transition-colors hover:border-line-strong hover:text-white"
        >
          <Play className="size-3" /> run
        </button>
      </div>
      <pre className="overflow-x-auto px-5 pt-4 pb-3 font-mono text-[12.5px] leading-6 text-fg">
        {YAML.map(([t, cls], i) => {
          const part = t.slice(0, Math.max(0, typed - YAML_OFFSETS[i]))
          return (
            <span key={i} className={cls}>
              {part}
            </span>
          )
        })}
        {!done && <span className="ml-px inline-block h-4 w-[7px] translate-y-[3px] animate-blink bg-white/80" />}
      </pre>
      <div key={run} className="mt-auto min-h-[150px] border-t border-line bg-black/40 px-5 py-3 font-mono text-[11px] leading-[19px]">
        {RUN_OUT.slice(0, out).map(([l, cls], i) => (
          <div key={i} className={`line-in whitespace-pre ${cls}`} style={{ animationDelay: run ? `${i * 90}ms` : undefined }}>
            {l}
          </div>
        ))}
        {done && out < RUN_OUT.length && <span className="inline-block h-3 w-[6px] animate-blink bg-white/70" />}
      </div>
    </div>
  )
}

export function Worktrees() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [phase, setPhaseState] = useState(reduced ? 8 : 0)
  const phaseRef = useRef(reduced ? 8 : 0)
  const pausedUntil = useRef(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [committed, setCommitted] = useState(false)
  const [manual, setManual] = useState(false)

  const setPhase = (p: number) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  // any interaction holds the auto demo for a while; it then resumes from wherever you left it
  const hold = () => {
    pausedUntil.current = Date.now() + 9000
    setManual(true)
  }

  useLoop(inView, !reduced, async ({ sleep }) => {
    while (Date.now() < pausedUntil.current) await sleep(400)
    setManual(false)
    const cur = phaseRef.current
    const next = cur >= FINAL ? -1 : cur + 1
    if (next <= 0) {
      setNotes({})
      setCommitted(false)
    }
    setPhase(next)
    await sleep(next === -1 ? 600 : PHASES[next])
  })

  const onLineClick = (i: number) => {
    hold()
    setNotes((n) => {
      const copy = { ...n }
      if (copy[i]) delete copy[i]
      else copy[i] = NOTE_PRESETS[Object.keys(n).length % NOTE_PRESETS.length]
      return copy
    })
  }
  const onAction = (i: number) => {
    hold()
    const p = phaseRef.current
    if (i === -1 || p < 5) {
      setPhase(5)
      setSelected('b')
      return
    }
    if (i === 0) setPhase(Math.max(p, 7))
    if (i === 1) setCommitted(true)
    if (i === 2) {
      setCommitted(true)
      setPhase(Math.max(p, 8))
    }
  }
  const onSelect = (k: string | null) => {
    hold()
    setSelected(k)
  }

  return (
    <section id="worktrees" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="02"
          label="Worktrees & review"
          title={
            <>
              Real git worktrees. <span className="text-dim">Nothing lands until you've read it.</span>
            </>
          }
          lede="Each agent gets its own checkout on its own branch, so four agents never fight over one file. When one is done you read the diff, pin notes to lines, send them back as one batch, and merge when it's right."
        />

        <div ref={ref} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="glass flex flex-col justify-between p-4 sm:p-7 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between gap-2 font-mono text-[11px] text-faint sm:mb-6">
              <span>acme-web · branch graph</span>
              <span className="inline-flex items-center gap-2">
                {manual && <span className="text-warn">● paused · you're driving</span>}
                <span className="hidden sm:inline">git worktree list → 4</span>
              </span>
            </div>
            <Graph phase={phase} selected={selected} onSelect={onSelect} reduced={reduced} />
          </div>
          <div className="lg:col-span-5">
            <DiffReview phase={phase} notes={notes} committed={committed} onLineClick={onLineClick} onAction={onAction} />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <YamlCard reduced={reduced} />
          </Reveal>
          <Reveal className="lg:col-span-7" delay={0.08}>
            <ul className="grid h-full gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
              {[
                ['Plain git', 'Every worktree is a normal checkout on disk. cd into it and use git like always.'],
                ['Line notes', 'Comment on any hunk, then send every note to the agent as one prompt.'],
                ['Ship from the diff', 'Commit, push or open a pull request without leaving the review.'],
              ].map(([t, d]) => (
                <li key={t} className="bg-black p-5">
                  <h3 className="text-[15px] font-medium text-white">{t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-dim">{d}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
