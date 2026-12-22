import { AnimatePresence, motion } from 'framer-motion'
import { Check, Zap } from 'lucide-react'
import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { AgentGlyph, SectionHead, StatusChip, type Status } from './ui'

const EASE = [0.16, 1, 0.3, 1] as const
const POP = { type: 'spring', stiffness: 520, damping: 30 } as const

interface Run {
  source: string
  bot: string
  agent: string
  trigger: string
  worktree: string
  checks: [string, string, string]
  result: string
}

/* one short run per trigger; the section plays them in turn */
const RUNS: Run[] = [
  {
    source: 'GitHub',
    bot: 'Reviewer',
    agent: 'Claude Code',
    trigger: 'Review requested on PR #284',
    worktree: 'review/pr-284',
    checks: ['pnpm test · 212 passed', 'read the diff · 9 files', 'checked against the review checklist'],
    result: 'Posted 3 comments on #284',
  },
  {
    source: 'Schedule',
    bot: 'Triage',
    agent: 'Codex',
    trigger: 'Weekdays at 09:00',
    worktree: 'triage/today',
    checks: ['14 new issues read', '2 look like blockers', 'labels applied'],
    result: 'Two blockers flagged in #eng',
  },
  {
    source: 'CI',
    bot: 'CI medic',
    agent: 'Codex',
    trigger: 'main failed: typecheck',
    worktree: 'fix/ci-typecheck',
    checks: ['reproduced · 3 errors', 'patched the missing type', 'tsc -b · clean'],
    result: 'Fix pushed as PR #291, checks green',
  },
  {
    source: 'Slack',
    bot: 'Support',
    agent: 'Claude Code',
    trigger: '#support: "export to CSV is broken"',
    worktree: 'repro/csv-export',
    checks: ['wrote a failing test', 'found the bad header row', 'fix + test passing'],
    result: 'Replied in thread with PR #293',
  },
]

/* 0 trigger · 1 worktree · 2-4 checks · 5 done */
type Phase = 0 | 1 | 2 | 3 | 4 | 5

export function Bots() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [run, setRun] = useState(0)
  const [phase, setPhase] = useState<Phase>(reduced ? 5 : 0)

  useLoop(inView, !reduced, async ({ sleep }) => {
    setPhase(0)
    await sleep(900)
    setPhase(1)
    await sleep(800)
    for (const p of [2, 3, 4] as const) {
      setPhase(p)
      await sleep(620)
    }
    setPhase(5)
    await sleep(2300)
    setRun((r) => (r + 1) % RUNS.length)
  })

  const r = RUNS[run]
  const status: Status = phase === 0 ? 'queued' : phase === 5 ? 'done' : 'running'
  const progress = [0.08, 0.3, 0.5, 0.7, 0.88, 1][phase]

  return (
    <section id="bots" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="05"
          label="Bots & automations"
          title={
            <>
              Bots that open <span className="text-dim">their own worktrees.</span>
            </>
          }
          lede="Give an agent a trigger. It opens a worktree, does the job and reports back. Anything risky waits for you."
        />

        <div ref={ref} className="mx-auto max-w-[760px]">
          {/* triggers: the one firing right now is lit */}
          <div className="flex flex-wrap justify-center gap-2">
            {RUNS.map((x, i) => (
              <button
                key={x.source}
                type="button"
                onClick={() => {
                  setRun(i)
                  setPhase(reduced ? 5 : 0)
                }}
                className={`relative cursor-pointer rounded-full border px-3.5 py-1.5 font-mono text-[11.5px] transition-colors duration-300 ${
                  i === run ? 'border-transparent text-black' : 'border-line text-dim hover:border-line-strong hover:text-white'
                }`}
              >
                {i === run && (
                  <motion.span layoutId="bot-trigger-pill" className="absolute inset-0 rounded-full bg-white" transition={POP} />
                )}
                <span className="relative">{x.source}</span>
              </button>
            ))}
          </div>

          {/* the bot card */}
          <div className="relative mt-6 overflow-hidden rounded-2xl border border-line bg-[linear-gradient(170deg,rgba(255,255,255,0.045),rgba(255,255,255,0.01)_60%)] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)]">
            {/* progress along the top edge, scaled not resized */}
            <div className="absolute inset-x-0 top-0 h-[2px] bg-white/[0.05]">
              <motion.span
                className={`absolute inset-0 origin-left ${phase === 5 ? 'bg-emerald-400/80' : 'bg-accent'}`}
                initial={false}
                animate={{ scaleX: progress }}
                transition={{ duration: 0.6, ease: EASE }}
              />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={run}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="p-5 sm:p-7"
              >
                {/* who + status */}
                <div className="flex items-center gap-3">
                  <span className="inline-grid size-9 place-items-center rounded-xl border border-line-strong bg-steel font-display text-[15px] font-semibold text-white">
                    {r.bot[0]}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[15px] font-medium text-white">{r.bot}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-faint">
                      <AgentGlyph agent={r.agent} className="size-3.5" />
                      {r.agent.toLowerCase()}
                    </div>
                  </div>
                  <span className="ml-auto">
                    <StatusChip status={status} />
                  </span>
                </div>

                {/* trigger */}
                <motion.div
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
                  className="mt-5 flex items-center gap-2.5 rounded-xl border border-line bg-black/30 px-3.5 py-2.5 text-[13.5px] text-fg"
                >
                  <Zap className="size-3.5 shrink-0 text-accent-hi" />
                  <span className="truncate">{r.trigger}</span>
                </motion.div>

                {/* worktree chip */}
                <div className="mt-3 h-8">
                  {phase >= 1 && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.6, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={POP}
                      className="inline-flex h-8 origin-left items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 font-mono text-[11.5px] text-accent-hi"
                    >
                      <span className="size-1.5 rounded-full bg-accent" />
                      worktree → {r.worktree}
                    </motion.span>
                  )}
                </div>

                {/* checks */}
                <ul className="mt-4 space-y-2">
                  {r.checks.map((c, k) => {
                    const on = phase >= k + 2
                    return (
                      <li key={c} className="flex items-center gap-3 text-[13.5px]">
                        <span
                          className={`relative grid size-5 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${
                            on ? 'border-emerald-400/70 bg-emerald-400/15' : 'border-line'
                          }`}
                        >
                          {on && (
                            <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={POP}>
                              <Check className="size-3 text-emerald-300" strokeWidth={3} />
                            </motion.span>
                          )}
                        </span>
                        <motion.span
                          initial={false}
                          animate={{ opacity: on ? 1 : 0.28, x: on ? 0 : -4 }}
                          transition={{ duration: 0.4, ease: EASE }}
                          className="text-dim"
                        >
                          {c}
                        </motion.span>
                      </li>
                    )
                  })}
                </ul>

                {/* result */}
                <div className="mt-5 h-11 border-t border-line pt-4">
                  <AnimatePresence initial={false}>
                    {phase === 5 && (
                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5, ease: EASE }}
                        className="flex items-center gap-2 text-[14px] font-medium text-white"
                      >
                        <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
                        {r.result}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <p className="mt-5 text-center font-mono text-[11px] text-faint">
            a bot = SOUL.md + skills + connectors + a trigger
          </p>
        </div>
      </div>
    </section>
  )
}
