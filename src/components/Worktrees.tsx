import { Check } from 'lucide-react'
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

// phase → how long to hold it (ms). -1 is the fade-out between loops.
const PHASES = [900, 900, 900, 900, 1400, 2000, 2200, 1500, 1600, 1300, 1300, 2800]
const FINAL = PHASES.length - 1

const forkPath = (b: Branch) =>
  `M ${b.fork} ${MAIN_Y} C ${b.fork + 26} ${MAIN_Y}, ${b.fork + 14} ${b.y}, ${b.fork + 44} ${b.y} L ${b.end} ${b.y}`
const mergePath = (b: Branch) =>
  `M ${b.end} ${b.y} C ${b.end + 30} ${b.y}, ${b.merge - 30} ${MAIN_Y}, ${b.merge} ${MAIN_Y}`

function branchState(b: Branch, phase: number) {
  if (phase >= b.mergeAt) return { label: 'merged', tone: 'text-white', dot: 'bg-white' }
  if (b.key === 'b' && phase >= 5) {
    if (phase === 7) return { label: 'revising', tone: 'text-accent-hi', dot: 'bg-accent animate-pulse-dot' }
    return { label: 'in review', tone: 'text-warn', dot: 'bg-warn animate-pulse-dot' }
  }
  return { label: 'running', tone: 'text-accent-hi', dot: 'bg-accent animate-pulse-dot' }
}

function Graph({ phase }: { phase: number }) {
  const shown = phase >= 0
  return (
    <div className={`relative pt-4 sm:pt-0 transition-opacity duration-500 ${shown ? 'opacity-100' : 'opacity-0'}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label="Three agent branches fork from main, get reviewed, and merge back.">
        <line x1="8" y1={MAIN_Y} x2={W - 8} y2={MAIN_Y} stroke="rgba(255,255,255,0.32)" strokeWidth="1.5" />
        {[22, 64].map((x) => (
          <circle key={x} cx={x} cy={MAIN_Y} r="3.5" fill="#000" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        ))}
        {BRANCHES.map((b) => {
          const forked = phase >= b.forkAt
          const merged = phase >= b.mergeAt
          const extra = b.key === 'b' && phase >= 7
          return (
            <g key={b.key}>
              <path
                d={forkPath(b)}
                pathLength={1}
                fill="none"
                stroke="#a9bfdf"
                strokeOpacity={merged ? 0.45 : 0.85}
                strokeWidth="1.5"
                strokeDasharray="1"
                strokeDashoffset={forked ? 0 : 1}
                style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.7,.2,1), stroke-opacity 600ms' }}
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
        return (
          <div
            key={b.key}
            className={`absolute flex -translate-y-[135%] items-center gap-1 font-mono text-[9px] whitespace-nowrap transition-[opacity,transform] duration-500 sm:gap-1.5 sm:text-[10.5px] ${
              phase >= b.forkAt ? 'opacity-100' : 'translate-x-2 opacity-0'
            }`}
            style={{ left: `${((b.fork + 46) / W) * 100}%`, top: `${(b.y / H) * 100}%` }}
          >
            <AgentGlyph agent={b.agent} className="size-3 sm:size-3.5" />
            <span className="text-fg">{b.name}</span>
            <span className={`hidden items-center gap-1 sm:inline-flex ${s.tone}`}>
              <span className={`size-1.5 rounded-full ${s.dot}`} />
              {s.label}
            </span>
          </div>
        )
      })}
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

function DiffReview({ phase }: { phase: number }) {
  const ref = useSpecular<HTMLDivElement>()
  const open = phase >= 5
  const noted = phase >= 6
  const revised = phase >= 7
  const merged = phase >= 8
  const action = phase === 6 ? 0 : phase === 7 ? 1 : phase >= 8 ? 2 : -1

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
              <div className="mx-auto mb-3 h-px w-16 bg-line-strong" />
              waiting for a branch to finish…
            </div>
          </div>
        )}
        {open &&
          DIFF.map((l, i) => {
            const isNoteLine = l.revised !== undefined
            const code = isNoteLine && revised ? l.revised : l.code
            return (
              <div key={i} className="line-in" style={{ animationDelay: `${i * 70}ms` }}>
                <div
                  className={`flex gap-3 px-4 whitespace-pre ${
                    l.t === '+' ? 'bg-accent/[0.07]' : l.t === '-' ? 'bg-bad/[0.07]' : ''
                  } ${isNoteLine && revised ? 'bg-accent/[0.16]' : ''}`}
                >
                  <span className="w-5 shrink-0 text-right text-faint">{l.n}</span>
                  <span className={l.t === '+' ? 'text-accent-hi' : l.t === '-' ? 'text-bad' : 'text-faint'}>{l.t}</span>
                  <span className={`truncate ${l.t === ' ' ? 'text-dim' : 'text-fg'}`}>{code}</span>
                </div>
                {isNoteLine && noted && (
                  <div className="line-in mx-4 my-1.5 rounded-lg border border-line-strong bg-steel px-3 py-2 font-sans text-[12.5px] leading-snug">
                    <span className="font-medium text-white">You</span>
                    <span className="text-dim"> · also bail when rows &lt; 1</span>
                    <div className="mt-1 font-mono text-[10.5px] text-faint">
                      {revised ? '→ sent to codex · revised in 1 commit' : 'line note · 1 of 1'}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line p-3">
        {['Send notes to agent', 'Commit', merged ? 'Merged' : 'Merge'].map((label, i) => (
          <span
            key={label}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-colors duration-300 ${
              action === i ? 'border-white bg-white text-black' : 'border-line text-dim'
            }`}
          >
            {i === 2 && merged && <Check className="size-3.5" />}
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

export function Worktrees() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [phase, setPhase] = useState(reduced ? 8 : 0)

  useLoop(inView, !reduced, async ({ sleep }) => {
    for (let p = 0; p <= FINAL; p++) {
      setPhase(p)
      await sleep(PHASES[p])
    }
    setPhase(-1)
    await sleep(600)
  })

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
            <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-faint sm:mb-6">
              <span>acme-web · branch graph</span>
              <span className="hidden sm:inline">git worktree list → 4</span>
            </div>
            <Graph phase={phase} />
          </div>
          <div className="lg:col-span-5">
            <DiffReview phase={phase} />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <div className="glass h-full overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 font-mono text-[11px] text-faint">
                <span className="shrink-0">vshu.yaml</span>
                <span className="truncate">runs on every new worktree</span>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-6 text-fg">
                <span className="text-accent-hi">scripts</span>:{'\n'}
                {'  '}
                <span className="text-accent-hi">setup</span>: |{'\n'}
                {'    '}cp ../.env.local .env.local{'\n'}
                {'    '}pnpm install --frozen-lockfile
              </pre>
            </div>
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
