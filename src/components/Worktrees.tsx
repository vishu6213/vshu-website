import { AnimatePresence, motion } from 'framer-motion'
import { Check, GitBranch } from 'lucide-react'
import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { AgentGlyph, SectionHead } from './ui'

/**
 * Worktrees: one card. Three agents each work in their own worktree; the demo walks through them one at a
 * time — the row lights up, its diff streams in on the right, the Merge button fills and the row reads
 * "merged". Click a row to jump to it.
 */

type Line = { t: ' ' | '+' | '-'; code: string }
type Row = { agent: string; branch: string; file: string; lines: Line[] }

const ROWS: Row[] = [
  {
    agent: 'Claude Code',
    branch: 'feat/checkout-vat',
    file: 'src/billing/checkout.ts',
    lines: [
      { t: ' ', code: 'export function total(cart: Cart) {' },
      { t: '-', code: '  return sum(cart.items)' },
      { t: '+', code: '  const net = sum(cart.items)' },
      { t: '+', code: '  return round(net * (1 + vatRate(cart)))' },
      { t: ' ', code: '}' },
    ],
  },
  {
    agent: 'Codex',
    branch: 'fix/pty-resize',
    file: 'src/main/pty/resize.ts',
    lines: [
      { t: ' ', code: 'export function applyPaneGeometry(id, dims) {' },
      { t: '-', code: '  pty.resize(dims.cols, dims.rows)' },
      { t: '+', code: '  if (dims.cols < 2) return' },
      { t: '+', code: '  queue.coalesce(id, () => pty.resize(dims))' },
      { t: ' ', code: '}' },
    ],
  },
  {
    agent: 'OpenCode',
    branch: 'chore/vite-8',
    file: 'package.json',
    lines: [
      { t: ' ', code: '"devDependencies": {' },
      { t: '-', code: '  "vite": "^7.1.0",' },
      { t: '+', code: '  "vite": "^8.0.0",' },
      { t: '-', code: '  "vite-plugin-legacy": "^5.4.0",' },
      { t: ' ', code: '}' },
    ],
  },
]

const count = (r: Row, t: '+' | '-') => r.lines.filter((l) => l.t === t).length
const ease = [0.16, 1, 0.3, 1] as const

export function Worktrees() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [active, setActive] = useState(0)
  const [stage, setStage] = useState(0) // 0 reading the diff, 1 merging, 2 merged
  const [merged, setMerged] = useState<number[]>([])
  const pausedUntil = useRef(0)

  useLoop(inView, !reduced, async ({ sleep }) => {
    for (let i = 0; i < ROWS.length; i++) {
      while (Date.now() < pausedUntil.current) await sleep(300)
      setActive(i)
      setStage(0)
      await sleep(2000)
      setStage(1)
      await sleep(900)
      setStage(2)
      setMerged((m) => (m.includes(i) ? m : [...m, i]))
      await sleep(1200)
    }
    await sleep(600)
    setMerged([])
  })

  const pick = (i: number) => {
    pausedUntil.current = Date.now() + 7000
    setActive(i)
    setStage(0)
    setMerged((m) => m.filter((x) => x !== i))
  }

  const row = ROWS[active]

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

        <motion.div
          ref={ref}
          initial={reduced ? undefined : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -12% 0px' }}
          transition={{ duration: 1, ease }}
          className="grid overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.012))] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          {/* worktrees */}
          <div className="border-b border-line p-3 sm:p-4 md:border-r md:border-b-0">
            <div className="flex items-center justify-between px-2 pt-1 pb-3 font-mono text-[11px] text-faint">
              <span>acme-web · worktrees</span>
              <span>{ROWS.length} open</span>
            </div>
            <ul className="space-y-1">
              {ROWS.map((r, i) => {
                const on = i === active
                const done = merged.includes(i)
                return (
                  <li key={r.branch}>
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      className="relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left"
                    >
                      {on ? (
                        <motion.span
                          layoutId="wt-active"
                          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                          className="absolute inset-0 rounded-xl border border-white/10 bg-white/[0.06]"
                        />
                      ) : null}
                      <AgentGlyph agent={r.agent} className="relative size-5" />
                      <span className="relative min-w-0 flex-1">
                        <span className={`block truncate text-[14px] transition-colors duration-300 ${on ? 'text-white' : 'text-dim'}`}>{r.agent}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-faint">
                          <GitBranch className="size-3" aria-hidden="true" />
                          <span className="truncate">{r.branch}</span>
                        </span>
                      </span>
                      <span className="relative shrink-0">
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={done ? 'done' : on ? 'review' : 'run'}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.25 }}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10.5px] ${
                              done
                                ? 'border-emerald-400/30 text-emerald-300'
                                : on
                                  ? 'border-warn/30 text-warn'
                                  : 'border-line text-faint'
                            }`}
                          >
                            {done ? (
                              <Check className="size-3" aria-hidden="true" />
                            ) : (
                              <span className={`size-1.5 rounded-full ${on ? 'bg-warn' : 'animate-pulse bg-accent'}`} />
                            )}
                            {done ? 'merged' : on ? 'in review' : 'running'}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          {/* diff of the active worktree */}
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 font-mono text-[12px] sm:px-5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={row.file}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="truncate text-faint"
                >
                  diff <span className="text-white">{row.file}</span>
                </motion.span>
              </AnimatePresence>
              <span className="shrink-0">
                <span className="text-white">+{count(row, '+')}</span> <span className="text-bad">−{count(row, '-')}</span>
              </span>
            </div>

            <div className="flex-1 py-2 font-mono text-[12.5px] sm:text-[13px]">
              {row.lines.map((l, li) => (
                <motion.div
                  key={`${active}-${li}`}
                  initial={reduced ? undefined : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45, delay: 0.1 + li * 0.11, ease }}
                  className={`flex gap-3 px-4 py-[3px] whitespace-pre sm:px-5 ${
                    l.t === '+' ? 'bg-emerald-400/[0.07]' : l.t === '-' ? 'bg-bad/[0.08]' : ''
                  }`}
                >
                  <span className={`w-3 shrink-0 ${l.t === '+' ? 'text-emerald-300' : l.t === '-' ? 'text-bad' : 'text-faint'}`}>{l.t}</span>
                  <span className={`truncate ${l.t === ' ' ? 'text-dim' : 'text-white'}`}>{l.code}</span>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
              <span className="font-mono text-[11px] text-faint">you read it · then it lands</span>
              <span className="relative inline-flex overflow-hidden rounded-full border border-line-strong px-4 py-1.5 text-[13px] text-white">
                <motion.span
                  initial={false}
                  animate={{ scaleX: stage >= 1 || reduced ? 1 : 0 }}
                  transition={{ duration: stage >= 1 ? 0.8 : 0.3, ease }}
                  className="absolute inset-0 origin-left bg-white"
                />
                <span className="relative inline-flex items-center gap-1.5 mix-blend-difference">
                  {stage === 2 || reduced ? <Check className="size-3.5" aria-hidden="true" /> : null}
                  {stage === 2 || reduced ? 'Merged' : 'Merge'}
                </span>
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
