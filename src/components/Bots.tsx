import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { AgentGlyph, Reveal, SectionHead, StatusChip, type Status } from './ui'

interface BotEvent {
  time: string
  minutes: number
  source: string
  bot: string
  agent: string
  trigger: string
  worktree: string
  working: string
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
    result: 'Plan ready. Start the work?',
    final: 'needs-you',
  },
]

interface Shown {
  i: number
  status: Status
}

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function EventCard({ e, status }: { e: BotEvent; status: Status }) {
  const body = status === 'queued' ? 'worktree requested' : status === 'running' ? e.working : e.result
  return (
    <li className="line-in grid grid-cols-[3.25rem_1fr] gap-3 border-b border-line px-4 py-4 last:border-b-0 sm:grid-cols-[4rem_1fr] sm:px-5">
      <div className="pt-0.5 font-mono text-[11px] text-faint">
        <div className="text-fg">{e.time}</div>
        <div className="mt-1 uppercase">{e.source}</div>
      </div>
      <div className="min-w-0">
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
        <p
          className={`mt-2 text-[13.5px] leading-snug ${
            status === 'needs-you' ? 'text-warn' : status === 'done' ? 'text-fg' : 'text-faint'
          }`}
        >
          {body}
        </p>
        {status === 'needs-you' && (
          <div className="mt-3 flex gap-2">
            <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px] font-medium text-black">Start</span>
            <span className="inline-flex h-7 items-center rounded-full border border-line px-3 text-[12px] text-dim">Edit plan</span>
          </div>
        )}
      </div>
    </li>
  )
}

export function Bots() {
  const ref = useRef<HTMLDivElement>(null)
  const glass = useSpecular<HTMLDivElement>()
  const inView = useInView(ref)
  const reduced = useReduced()
  const [shown, setShown] = useState<Shown[]>(() => (reduced ? EVENTS.map((e, i) => ({ i, status: e.final })) : []))
  const [clock, setClock] = useState(reduced ? 587 : 538)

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
      const set = (status: Status) => setShown((s) => s.map((x) => (x.i === i ? { ...x, status } : x)))
      setShown((s) => [...s, { i, status: 'queued' }])
      await sleep(700)
      set('running')
      await sleep(1700)
      set(e.final)
      await sleep(900)
    }
    await sleep(4200)
  })

  const settled = shown.filter((s) => s.status === 'done').length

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
              <span className="font-mono text-[11px] text-faint">bots · today</span>
              <span className="ml-auto font-mono text-[12px] text-white tabular-nums">Fri {fmt(clock)}</span>
              <span className="font-mono text-[11px] text-faint">{settled} handled</span>
            </div>
            <ul className="min-h-[280px] lg:min-h-[460px]" aria-live="off">
              {shown.map((s) => (
                <EventCard key={s.i} e={EVENTS[s.i]} status={s.status} />
              ))}
            </ul>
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
              <div className="mt-6 flex flex-wrap gap-1.5">
                {['coding', 'releases', 'support', 'planning', 'ops', 'personal'].map((t) => (
                  <span key={t} className="rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-dim">
                    {t}
                  </span>
                ))}
              </div>
              <p className="mt-2 font-mono text-[11px] text-faint">template categories</p>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={0.08}>
            <div className="glass overflow-hidden">
              <div className="border-b border-line px-5 py-3 font-mono text-[11px] text-faint">or straight from the CLI</div>
              <pre className="overflow-x-auto p-5 font-mono text-[12px] leading-6 text-fg">
                <span className="text-accent">❯ </span>vshu automations create \{'\n'}
                {'    '}--name <span className="text-accent-hi">"PR review"</span> --trigger hourly \{'\n'}
                {'    '}--precheck <span className="text-accent-hi">"gh pr list --json number"</span> \{'\n'}
                {'    '}--prompt <span className="text-accent-hi">"Review requested PRs"</span> \{'\n'}
                {'    '}--provider codex --repo acme-web --disabled
              </pre>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
