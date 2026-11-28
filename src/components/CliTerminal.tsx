import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { Reveal, SectionHead, WindowControls } from './ui'

interface Preset {
  id: string
  tab: string
  blurb: string
  cmds: { cmd: string; out: string[] }[]
}

const PRESETS: Preset[] = [
  {
    id: 'worktree',
    tab: 'worktree',
    blurb: 'Spin up a worktree and hand it a prompt.',
    cmds: [
      {
        cmd: 'vshu worktree create --name fix-login --agent codex --prompt "Investigate the flaky login test" --json',
        out: [
          '{ "ok": true,',
          '  "worktree": "acme-web::.worktrees/fix-login",',
          '  "branch": "fix-login",',
          '  "setup": "vshu.yaml scripts.setup ✓",',
          '  "agent": "codex · started" }',
        ],
      },
    ],
  },
  {
    id: 'terminal',
    tab: 'terminal',
    blurb: 'Send keys to any terminal and wait for the agent to go idle.',
    cmds: [
      { cmd: 'vshu terminal send --text "pnpm test" --enter --json', out: ['{ "ok": true, "accepted": true, "submitted": true }'] },
      {
        cmd: 'vshu terminal wait --for tui-idle --timeout-ms 30000 --json',
        out: ['{ "ok": true, "state": "tui-idle", "waitedMs": 8412 }'],
      },
    ],
  },
  {
    id: 'orchestration',
    tab: 'orchestration',
    blurb: 'Agents start workers, message each other and ask you to sign off.',
    cmds: [
      {
        cmd: 'vshu orchestration run-create --objective "Split checkout QA and summarize blockers"',
        out: ['✓ run created · run_7f2'],
      },
      {
        cmd: 'vshu orchestration worker-start --task tk_19 --worktree new-child --name billing-audit --agent codex',
        out: ['✓ worker billing-audit → codex (child of fix-login)'],
      },
      {
        cmd: 'vshu orchestration send --to @idle --subject "Anyone free?"',
        out: ['✓ delivered to 2 idle workers'],
      },
    ],
  },
  {
    id: 'automations',
    tab: 'automations',
    blurb: 'Put a prompt on a schedule. Start it disabled, run it when ready.',
    cmds: [
      {
        cmd: 'vshu automations create --name "Weekday triage" --trigger weekdays --time 09:00 --prompt "Triage new issues and summarize blockers" --provider codex --repo acme-web --disabled --json',
        out: ['{ "ok": true, "id": "auto_31", "enabled": false,', '  "next": "Mon 09:00 (local)" }'],
      },
    ],
  },
  {
    id: 'status',
    tab: 'status',
    blurb: 'Check what the app and every agent are doing.',
    cmds: [
      {
        cmd: 'vshu status --json',
        out: [
          '{ "ok": true,',
          '  "app": { "running": true },',
          '  "runtime": { "reachable": true, "host": "local" },',
          '  "worktrees": 4, "agents": { "running": 3, "needsYou": 1 } }',
        ],
      },
    ],
  },
]

interface Row {
  id: number
  kind: 'cmd' | 'out'
  text: string
  typing?: boolean
}

function settled(p: Preset): Row[] {
  let id = 0
  return p.cmds.flatMap((c) => [{ id: id++, kind: 'cmd' as const, text: c.cmd }, ...c.out.map((o) => ({ id: id++, kind: 'out' as const, text: o }))])
}

export function CliTerminal() {
  const ref = useRef<HTMLDivElement>(null)
  const glass = useSpecular<HTMLDivElement>()
  const inView = useInView(ref)
  const reduced = useReduced()
  const [index, setIndex] = useState(0)
  const [rows, setRows] = useState<Row[]>(() => (reduced ? settled(PRESETS[0]) : []))
  const pick = useRef<number | null>(null)

  useLoop(inView, !reduced, async ({ sleep }) => {
    const interrupted = () => pick.current !== null
    let i = 0
    for (;;) {
      if (pick.current !== null) {
        i = pick.current
        pick.current = null
      }
      const preset = PRESETS[i]
      setIndex(i)
      setRows([])
      let id = 0
      await sleep(350)
      for (const c of preset.cmds) {
        if (interrupted()) break
        const rowId = id++
        setRows((r) => [...r, { id: rowId, kind: 'cmd', text: '', typing: true }])
        for (let k = 0; k < c.cmd.length && !interrupted(); k += 3) {
          const part = c.cmd.slice(0, k + 3)
          setRows((r) => r.map((row) => (row.id === rowId ? { ...row, text: part } : row)))
          await sleep(22)
        }
        if (interrupted()) break
        setRows((r) => r.map((row) => (row.id === rowId ? { ...row, text: c.cmd, typing: false } : row)))
        await sleep(380)
        for (const o of c.out) {
          const oid = id++
          setRows((r) => [...r, { id: oid, kind: 'out', text: o }])
          await sleep(90)
        }
        await sleep(700)
      }
      for (let t = 0; t < 18 && !interrupted(); t++) await sleep(250)
      if (!interrupted()) i = (i + 1) % PRESETS.length
    }
  })

  const select = (i: number) => {
    setIndex(i)
    if (reduced) {
      setRows(settled(PRESETS[i]))
      return
    }
    pick.current = i
    setRows([])
  }

  return (
    <section id="cli" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="04"
          label="Terminals & CLI"
          title={
            <>
              Script the whole IDE <span className="text-dim">from any shell.</span>
            </>
          }
          lede={
            <>
              The <code className="font-mono text-[0.92em] text-fg">vshu</code> command ships with the app. You can use it
              from a script; agents use it to start helpers in new worktrees, read each other's terminals and hand work
              off without you copying anything between windows.
            </>
          }
        />

        <div ref={ref} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <div role="tablist" aria-label="CLI examples" className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
              {PRESETS.map((p, i) => (
                <button
                  key={p.id}
                  role="tab"
                  type="button"
                  aria-selected={i === index}
                  onClick={() => select(i)}
                  className={`group relative bg-black px-4 py-3 text-left transition-colors hover:bg-white/[0.03] sm:px-5 sm:py-4 ${
                    i === index ? 'bg-white/[0.04]' : ''
                  }`}
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-px transition-colors ${i === index ? 'bg-accent-hi' : 'bg-transparent'}`}
                  />
                  <span className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-faint">0{i + 1}</span>
                    <span className={`font-mono text-[13px] ${i === index ? 'text-white' : 'text-dim'}`}>vshu {p.tab}</span>
                  </span>
                  <span className="mt-1 block pl-7 text-[12.5px] leading-snug text-faint sm:text-[13px]">{p.blurb}</span>
                </button>
              ))}
            </div>
          </Reveal>

          <div ref={glass} className="glass flex min-h-[260px] flex-col overflow-hidden sm:min-h-[380px] lg:col-span-8">
            <div className="flex h-11 items-center gap-3 border-b border-line px-4">
              <span className="font-mono text-[11px] text-faint">pwsh · ~/acme-web</span>
              <span className="ml-auto">
                <WindowControls />
              </span>
            </div>
            <div className="flex-1 overflow-hidden p-4 font-mono text-[12px] leading-[1.7] sm:p-6 sm:text-[12.5px] sm:leading-[1.75]" aria-live="off">
              {rows.map((r) =>
                r.kind === 'cmd' ? (
                  <div key={r.id} className="mt-3 break-all first:mt-0">
                    <span className="text-accent select-none">❯ </span>
                    <span className="text-white">{r.text}</span>
                    {r.typing && <span className="ml-0.5 inline-block h-3.5 w-[7px] translate-y-[2px] animate-blink bg-accent-hi" />}
                  </div>
                ) : (
                  <div key={r.id} className="line-in break-all whitespace-pre-wrap text-dim">
                    {r.text}
                  </div>
                ),
              )}
              {!rows.some((r) => r.typing) && (
                <div className="mt-3">
                  <span className="text-accent select-none">❯ </span>
                  <span className="inline-block h-3.5 w-[7px] translate-y-[2px] animate-blink bg-white/70" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
