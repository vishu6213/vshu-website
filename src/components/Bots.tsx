import { AnimatePresence, motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { AgentGlyph, Reveal, SectionHead, StatusChip, type Status } from './ui'

const EASE = [0.16, 1, 0.3, 1] as const

interface BotEvent {
  time: string
  minutes: number
  source: string
  bot: string
  agent: string
  trigger: string
  worktree: string
  working: string
  steps: string[]
  result: string
  final: Status
}

const EVENTS: BotEvent[] = [
  {
    time: '09:00',
    minutes: 540,
    source: 'schedule',
    bot: 'Triage',
    agent: 'Codex',
    trigger: 'Weekdays at 09:00',
    worktree: 'triage/nov-28',
    working: 'reading new issues…',
    steps: ['gh issue list --state open --limit 40', 'classified 14 issues · 2 look like blockers', 'applying labels…'],
    result: 'New issues labelled, two blockers flagged in #eng',
    final: 'done',
  },
  {
    time: '09:14',
    minutes: 554,
    source: 'github',
    bot: 'Reviewer',
    agent: 'Claude Code',
    trigger: 'Review requested on PR #284',
    worktree: 'review/pr-284',
    working: 'checking out pr-284, running tests…',
    steps: ['git worktree add review/pr-284', 'pnpm test · 212 passed', 'reading diff · 9 files, +318 −74'],
    result: 'Line comments posted on #284',
    final: 'done',
  },
  {
    time: '09:31',
    minutes: 571,
    source: 'ci',
    bot: 'CI medic',
    agent: 'Codex',
    trigger: 'main failed: typecheck',
    worktree: 'fix/ci-typecheck',
    working: 'reproducing the failure…',
    steps: ['tsc -b · 3 errors in src/billing/vat.ts', 'patched missing Region type', 'tsc -b · clean, pushing branch'],
    result: 'Fix pushed as PR #291, checks green',
    final: 'done',
  },
  {
    time: '09:47',
    minutes: 587,
    source: 'linear',
    bot: 'Planner',
    agent: 'Claude Code',
    trigger: 'ACME-412 moved to Ready',
    worktree: 'acme-412-vat',
    working: 'drafting a plan…',
    steps: ['read ACME-412 and 3 linked tickets', 'mapped touched modules: billing, checkout', 'writing PLAN.md · 6 steps'],
    result: 'Plan ready. Start the work?',
    final: 'needs-you',
  },
]

interface Shown {
  i: number
  status: Status
  step: number
  note?: string
}

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function EventCard({
  e,
  s,
  onStart,
  onEdit,
}: {
  e: BotEvent
  s: Shown
  onStart: () => void
  onEdit: () => void
}) {
  const { status } = s
  const body = s.note ?? (status === 'queued' ? 'worktree requested' : status === 'running' ? e.working : e.result)
  const running = status === 'running'
  const progress = status === 'queued' ? 0.06 : running ? 0.15 + (s.step / e.steps.length) * 0.7 : 1
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.6, ease: EASE }}
      className="relative grid grid-cols-[3.25rem_1fr] gap-3 border-b border-line px-4 py-4 last:border-b-0 sm:grid-cols-[4rem_1fr] sm:px-5"
    >
      {/* timeline node */}
      <span
        aria-hidden
        className="absolute top-[1.35rem] left-[4.625rem] -translate-x-1/2 sm:left-[5.625rem]"
      >
        <span
          className={`relative block size-2.5 rounded-full border ${
            status === 'done'
              ? 'border-white/70 bg-white/80'
              : status === 'needs-you'
                ? 'border-warn bg-warn'
                : 'border-accent bg-black'
          }`}
        >
          {(running || status === 'needs-you') && (
            <span
              className={`absolute -inset-1.5 animate-ping rounded-full ${status === 'needs-you' ? 'bg-warn/30' : 'bg-accent/30'}`}
            />
          )}
        </span>
      </span>
      <div className="pt-0.5 font-mono text-[11px] text-faint">
        <div className="text-fg">{e.time}</div>
        <div className="mt-1 uppercase">{e.source}</div>
      </div>
      <div className="min-w-0 pl-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="inline-grid size-6 place-items-center rounded-md border border-line-strong bg-steel font-display text-[12px] font-semibold text-white">
            {e.bot[0]}
          </span>
          <span className="text-[14px] font-medium text-white">{e.bot}</span>
          <span className="text-[13px] text-faint">·</span>
          <span className="min-w-0 truncate text-[13px] text-dim">{e.trigger}</span>
          <span className="ml-auto">
            <StatusChip status={status} />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 font-mono text-[11px] text-faint">
          <AgentGlyph agent={e.agent} className="size-3.5" />
          <span>{e.agent.toLowerCase()}</span>
          <span>→</span>
          <span className="truncate text-dim">{e.worktree}</span>
        </div>

        {/* progress */}
        <div className="relative mt-2.5 h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
          <motion.span
            className={`absolute inset-y-0 left-0 rounded-full ${
              status === 'needs-you' ? 'bg-warn/80' : status === 'done' ? 'bg-white/50' : 'bg-accent'
            }`}
            initial={{ width: '0%' }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.8, ease: EASE }}
          />
          {(running || status === 'queued') && (
            <span className="absolute inset-0 animate-[bar-shine_1.6s_linear_infinite] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)] bg-[length:40%_100%] bg-no-repeat" />
          )}
        </div>

        <AnimatePresence initial={false}>
          {running && s.step > 0 && (
            <motion.ul
              key="steps"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="mt-2 space-y-0.5 overflow-hidden rounded-lg border border-line bg-black/40 px-2.5 py-2 font-mono text-[11px] text-dim"
            >
              {e.steps.slice(0, s.step).map((line, k) => (
                <motion.li
                  key={line}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                  className="truncate"
                >
                  <span className={k === s.step - 1 ? 'text-accent' : 'text-faint'}>{k === s.step - 1 ? '›' : '✓'}</span> {line}
                  {k === s.step - 1 && <span className="ml-0.5 inline-block h-3 w-1.5 translate-y-0.5 animate-blink bg-accent/80" />}
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={body}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25 }}
            className={`mt-2 text-[13.5px] leading-snug ${
              status === 'needs-you' ? 'text-warn' : status === 'done' ? 'text-fg' : 'text-faint'
            }`}
          >
            {body}
          </motion.p>
        </AnimatePresence>
        {status === 'needs-you' && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex h-7 cursor-pointer items-center rounded-full bg-white px-3 text-[12px] font-medium text-black transition-transform hover:scale-[1.04] active:scale-95"
            >
              Start
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-7 cursor-pointer items-center rounded-full border border-line px-3 text-[12px] text-dim transition-colors hover:border-line-strong hover:text-white"
            >
              Edit plan
            </button>
          </motion.div>
        )}
      </div>
    </motion.li>
  )
}

/* ---------------- template categories ---------------- */

const CATS: Record<string, { name: string; trigger: string; agent: string }[]> = {
  coding: [
    { name: 'Reviewer', trigger: 'review requested', agent: 'Claude Code' },
    { name: 'CI medic', trigger: 'main goes red', agent: 'Codex' },
    { name: 'Dep bumper', trigger: 'Mondays 08:00', agent: 'Codex' },
  ],
  releases: [
    { name: 'Changelog', trigger: 'tag pushed', agent: 'Claude Code' },
    { name: 'Release notes', trigger: 'milestone closed', agent: 'Claude Code' },
    { name: 'Smoke tester', trigger: 'deploy finished', agent: 'Codex' },
  ],
  support: [
    { name: 'Inbox triage', trigger: 'new support email', agent: 'Claude Code' },
    { name: 'Repro builder', trigger: 'bug label added', agent: 'Codex' },
    { name: 'FAQ writer', trigger: 'weekly, Fri 16:00', agent: 'Claude Code' },
  ],
  planning: [
    { name: 'Planner', trigger: 'ticket moved to Ready', agent: 'Claude Code' },
    { name: 'Estimator', trigger: 'ticket created', agent: 'Codex' },
    { name: 'Standup', trigger: 'weekdays 09:30', agent: 'Claude Code' },
  ],
  ops: [
    { name: 'Log watcher', trigger: 'error spike alert', agent: 'Codex' },
    { name: 'Cost check', trigger: 'daily 07:00', agent: 'Claude Code' },
    { name: 'Cleanup', trigger: 'stale worktrees > 14d', agent: 'Codex' },
  ],
  personal: [
    { name: 'Digest', trigger: 'daily 18:00', agent: 'Claude Code' },
    { name: 'Reading list', trigger: 'link saved', agent: 'Claude Code' },
    { name: 'Focus guard', trigger: 'calendar block starts', agent: 'Codex' },
  ],
}
const CAT_KEYS = Object.keys(CATS)

function Categories({ inView, reduced }: { inView: boolean; reduced: boolean }) {
  const [cat, setCat] = useState('coding')
  const [picked, setPicked] = useState(false)

  useLoop(inView, !reduced && !picked, async ({ sleep }) => {
    await sleep(3200)
    setCat((c) => CAT_KEYS[(CAT_KEYS.indexOf(c) + 1) % CAT_KEYS.length])
  })

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
        {CAT_KEYS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={cat === t}
            onClick={() => {
              setPicked(true)
              setCat(t)
            }}
            className={`relative cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${
              cat === t ? 'border-transparent text-black' : 'border-line text-dim hover:border-line-strong hover:text-white'
            }`}
          >
            {cat === t && (
              <motion.span
                layoutId="bot-cat-pill"
                className="absolute inset-0 rounded-full bg-white"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{t}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 min-h-[124px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={cat}
            initial="hide"
            animate="show"
            exit="out"
            variants={{
              hide: {},
              show: { transition: { staggerChildren: 0.06 } },
              out: { opacity: 0, transition: { duration: 0.15 } },
            }}
            className="grid gap-1.5"
          >
            {CATS[cat].map((b) => (
              <motion.li
                key={b.name}
                variants={{
                  hide: { opacity: 0, y: 8, filter: 'blur(4px)' },
                  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.4, ease: EASE } },
                }}
                className="group flex items-center gap-2.5 rounded-lg border border-line bg-white/[0.02] px-3 py-2 transition-colors hover:border-line-strong hover:bg-white/[0.04]"
              >
                <span className="inline-grid size-5 place-items-center rounded-md border border-line-strong bg-steel font-display text-[10.5px] font-semibold text-white">
                  {b.name[0]}
                </span>
                <span className="text-[13px] text-white">{b.name}</span>
                <span className="min-w-0 truncate font-mono text-[11px] text-faint">on {b.trigger}</span>
                <AgentGlyph agent={b.agent} className="ml-auto size-3.5 opacity-70 transition-opacity group-hover:opacity-100" />
              </motion.li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>
      <p className="mt-2 font-mono text-[11px] text-faint">template categories · click one</p>
    </>
  )
}

/* ---------------- typewriter CLI ---------------- */

const CMD: { t: string; c?: string }[] = [
  { t: 'vshu automations create \\\n' },
  { t: '    --name ' },
  { t: '"PR review"', c: 'text-accent-hi' },
  { t: ' --trigger hourly \\\n' },
  { t: '    --precheck ' },
  { t: '"gh pr list --json number"', c: 'text-accent-hi' },
  { t: ' \\\n' },
  { t: '    --prompt ' },
  { t: '"Review requested PRs"', c: 'text-accent-hi' },
  { t: ' \\\n' },
  { t: '    --provider codex --repo acme-web --disabled' },
]
const CMD_LEN = CMD.reduce((n, p) => n + p.t.length, 0)
const CMD_START = CMD.map((_, k) => CMD.slice(0, k).reduce((n, p) => n + p.t.length, 0))
const OUT = [
  { t: '✓ automation "PR review" created (id au_7f3c)', c: 'text-fg' },
  { t: '  trigger   every hour · precheck gates empty runs', c: 'text-dim' },
  { t: '  provider  codex → new worktree per run', c: 'text-dim' },
  { t: '  status    disabled · enable with `vshu automations enable au_7f3c`', c: 'text-faint' },
]

function CliCard({ active, reduced }: { active: boolean; reduced: boolean }) {
  const [typed, setTyped] = useState(reduced ? CMD_LEN : 0)
  const [out, setOut] = useState(reduced ? OUT.length : 0)

  useLoop(active, !reduced, async ({ sleep }) => {
    setTyped(0)
    setOut(0)
    await sleep(500)
    for (let n = 1; n <= CMD_LEN; n += 2) {
      setTyped(n)
      await sleep(28)
    }
    setTyped(CMD_LEN)
    await sleep(450)
    for (let k = 1; k <= OUT.length; k++) {
      setOut(k)
      await sleep(k === 1 ? 600 : 260)
    }
    await sleep(5200)
  })

  const parts = CMD.map((p, k) => {
    const take = Math.max(0, Math.min(p.t.length, typed - CMD_START[k]))
    return take ? (
      <span key={k} className={p.c}>
        {p.t.slice(0, take)}
      </span>
    ) : null
  })
  const done = typed >= CMD_LEN

  return (
    <pre className="min-h-[248px] overflow-x-auto p-5 font-mono text-[12px] leading-6 text-fg">
      <span className="text-accent">❯ </span>
      {parts}
      {!done && <span className="ml-px inline-block h-3.5 w-1.5 translate-y-0.5 animate-blink bg-white/80" />}
      {done && out === 0 && <span className="block text-faint">…</span>}
      {OUT.slice(0, out).map((o) => (
        <motion.span
          key={o.t}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
          className={`block ${o.c}`}
        >
          {o.t}
        </motion.span>
      ))}
    </pre>
  )
}

/* ---------------- section ---------------- */

export function Bots() {
  const ref = useRef<HTMLDivElement>(null)
  const cliRef = useRef<HTMLDivElement>(null)
  const glass = useSpecular<HTMLDivElement>()
  const inView = useInView(ref)
  const cliInView = useInView(cliRef)
  const reduced = useReduced()
  const [shown, setShown] = useState<Shown[]>(() =>
    reduced ? EVENTS.map((e, i) => ({ i, status: e.final, step: e.steps.length })) : [],
  )
  const [clock, setClock] = useState(reduced ? 587 : 538)
  const [secs, setSecs] = useState(0)
  const [cliRun, setCliRun] = useState(0)

  // live seconds hand while on screen
  useEffect(() => {
    if (!inView || reduced) return
    const id = window.setInterval(() => setSecs((x) => (x + 1) % 60), 1000)
    return () => window.clearInterval(id)
  }, [inView, reduced])

  useLoop(inView, !reduced, async ({ sleep }) => {
    setShown([])
    let now = 538
    setClock(now)
    await sleep(600)
    for (let i = 0; i < EVENTS.length; i++) {
      const e = EVENTS[i]
      while (now < e.minutes) {
        now += Math.max(1, Math.round((e.minutes - now) / 4))
        setClock(now)
        await sleep(70)
      }
      const patch = (p: Partial<Shown>) => setShown((s) => s.map((x) => (x.i === i ? { ...x, ...p } : x)))
      setShown((s) => [...s, { i, status: 'queued', step: 0 }])
      await sleep(700)
      patch({ status: 'running' })
      for (let k = 1; k <= e.steps.length; k++) {
        await sleep(650)
        patch({ step: k })
      }
      await sleep(700)
      patch({ status: e.final })
      await sleep(900)
    }
    await sleep(6500)
  })

  const decide = (i: number, start: boolean) => {
    setShown((s) =>
      s.map((x) =>
        x.i === i
          ? start
            ? { ...x, status: 'running', step: 0, note: 'Started · Claude Code is working in acme-412-vat' }
            : { ...x, status: 'queued', note: 'PLAN.md opened for your edits' }
          : x,
      ),
    )
  }

  const settled = shown.filter((s) => s.status === 'done').length
  const lastRunning = shown.some((s) => s.status === 'running' || s.status === 'queued')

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
          lede="A bot is an agent with a name, a memory and a set of skills. Point it at a schedule or an event, like a review request, a red CI run or a ticket moving to Ready, and it starts a worktree, does the job and reports back. Anything risky waits for you."
        />

        <div ref={ref} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div ref={glass} className="glass overflow-hidden lg:col-span-7 lg:row-span-2">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <span className="relative flex size-2">
                {lastRunning && <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />}
                <span className={`relative size-2 rounded-full ${lastRunning ? 'bg-accent' : 'bg-white/30'}`} />
              </span>
              <span className="font-mono text-[11px] text-faint">bots · today</span>
              <span className="ml-auto font-mono text-[12px] text-white tabular-nums">
                Fri {fmt(clock)}
                <span className="text-faint">:{String(secs).padStart(2, '0')}</span>
              </span>
              <span className="font-mono text-[11px] text-faint tabular-nums">{settled} handled</span>
            </div>
            <div className="relative">
              {/* timeline rail with a travelling light */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-[4.625rem] w-px -translate-x-1/2 overflow-hidden bg-gradient-to-b from-white/[0.02] via-white/10 to-white/[0.02] sm:left-[5.625rem]"
              >
                {!reduced && (
                  <span className="absolute left-0 h-24 w-px animate-[bot-rail_3.6s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-accent to-transparent shadow-[0_0_10px_2px_rgba(160,190,255,0.5)]" />
                )}
              </div>
              <ul className="min-h-[280px] lg:min-h-[460px]" aria-live="off">
                <AnimatePresence initial={false}>
                  {shown.map((s) => (
                    <EventCard
                      key={s.i}
                      e={EVENTS[s.i]}
                      s={s}
                      onStart={() => decide(s.i, true)}
                      onEdit={() => decide(s.i, false)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </div>

          <Reveal className="lg:col-span-5">
            <div className="rounded-2xl border border-line p-5 sm:p-6">
              <h3 className="font-mono text-[11px] tracking-[0.12em] text-faint uppercase">What a bot is made of</h3>
              <dl className="mt-4 grid gap-3.5 text-[14px]">
                {[
                  ['SOUL.md', 'who it is, what it should and should not do'],
                  ['Skills', 'pr-review-checklist, ci-failure-triage, release-notes-style…'],
                  ['Connectors', 'Slack, Linear, Jira, GitHub, Gmail'],
                  ['Triggers', 'cron schedules and repo or channel events'],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-3 sm:grid-cols-[6.5rem_1fr]">
                    <dt className="font-mono text-[12.5px] text-white">{k}</dt>
                    <dd className="text-dim">{v}</dd>
                  </div>
                ))}
              </dl>
              <Categories inView={inView} reduced={reduced} />
            </div>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={0.08}>
            <div ref={cliRef} className="glass overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-5 py-3 font-mono text-[11px] text-faint">
                <span className="flex gap-1.5">
                  <span className="size-2 rounded-full bg-white/15" />
                  <span className="size-2 rounded-full bg-white/15" />
                  <span className="size-2 rounded-full bg-white/15" />
                </span>
                <span className="ml-1">or straight from the CLI</span>
                <button
                  type="button"
                  onClick={() => setCliRun((n) => n + 1)}
                  aria-label="Replay command"
                  className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-faint transition-colors hover:bg-white/5 hover:text-white"
                >
                  <RotateCcw className="size-3" />
                  replay
                </button>
              </div>
              <CliCard key={cliRun} active={cliInView} reduced={reduced} />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
