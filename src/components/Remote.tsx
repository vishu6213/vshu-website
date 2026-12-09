import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { AgentGlyph, Reveal, SectionHead, StatusChip, type Status } from './ui'

interface Row {
  branch: string
  agent: string
  log: string[]
}

const HOSTS: { name: string; desc: string; tag?: string; short: string; rows: Row[] }[] = [
  {
    name: 'Local',
    desc: 'Your Windows machine. The default.',
    short: 'local',
    rows: [
      {
        branch: 'feat/checkout-vat',
        agent: 'Claude Code',
        log: ['$ pnpm test checkout', '✓ vat.spec.ts (12)', '● editing src/cart/total.ts', '+ applyVat(rate, region)', '✓ typecheck clean'],
      },
      {
        branch: 'fix/pty-resize',
        agent: 'Codex',
        log: ['reading src/pty/resize.rs', '● patch: debounce SIGWINCH', '$ cargo test pty', '✓ 31 passed', '? wants to git push'],
      },
      {
        branch: 'docs/readme-gifs',
        agent: 'Gemini',
        log: ['$ vhs demo.tape', '● rendering 4 clips', '✓ docs/demo.gif (2.1 MB)', '● updating README.md'],
      },
    ],
  },
  {
    name: 'WSL',
    desc: 'Worktrees and terminals inside a WSL2 distro.',
    short: 'wsl · ubuntu',
    rows: [
      {
        branch: 'test/login-e2e',
        agent: 'Antigravity',
        log: ['$ npx playwright test login', '● chromium · 6 specs', '✓ redirects after sign-in', '✗ remembers session → retry', '✓ passed on retry'],
      },
      {
        branch: 'chore/node-24',
        agent: 'OpenCode',
        log: ['$ nvm install 24', '● bumping engines', '$ pnpm i', '✓ lockfile updated'],
      },
      {
        branch: 'fix/locale-dates',
        agent: 'Claude Code',
        log: ['grep -r toLocaleDateString', '● 7 call sites', '+ formatDate(d, locale)', '✓ snapshots updated'],
      },
    ],
  },
  {
    name: 'SSH',
    desc: 'A dev box or GPU host you already have, worked on as if it were local.',
    short: 'ssh · gpu-box',
    rows: [
      {
        branch: 'chore/vite-8',
        agent: 'OpenCode',
        log: ['$ pnpm up vite@8', '● migrating vite.config.ts', '$ pnpm build', '✓ built in 3.2s'],
      },
      {
        branch: 'perf/embed-batch',
        agent: 'Codex',
        log: ['$ python bench.py --batch 64', '● gpu 0: 78% util', '✓ 2.4× faster', '● writing notes'],
      },
      {
        branch: 'feat/onnx-export',
        agent: 'Claude Code',
        log: ['reading model/export.py', '+ opset 19 support', '$ pytest -k onnx', '✓ 9 passed'],
      },
    ],
  },
  {
    name: 'Remote Vshu server',
    desc: 'One always-on machine keeps the worktrees and agents; your laptop connects over Tailscale or LAN.',
    tag: 'beta',
    short: 'server · tailnet',
    rows: [
      {
        branch: 'feat/billing-portal',
        agent: 'Claude Code',
        log: ['● planning 4 steps', '+ routes/billing.tsx', '$ pnpm test billing', '✓ 18 passed'],
      },
      {
        branch: 'nightly/deps',
        agent: 'Codex',
        log: ['automation: nightly deps', '$ pnpm outdated', '● 6 minor bumps', '✓ PR #412 opened'],
      },
      {
        branch: 'triage/issue-388',
        agent: 'Grok',
        log: ['reading issue #388', '● reproducing on main', '✓ root cause: stale cache', '● drafting fix'],
      },
    ],
  },
]

/** The phone itself is the fifth "host" — its row in the list lights up while it's paired. */
const PHONE_HOST = { name: 'Phone', desc: 'Status, scrollback, terminal input and approvals from the mobile companion.', tag: 'beta' }

const pad = (n: number) => String(n).padStart(2, '0')

function Signal() {
  return (
    <svg viewBox="0 0 18 12" className="h-[9px] w-[14px]" fill="currentColor" aria-hidden="true">
      <rect x="0" y="8" width="3" height="4" rx="0.8" />
      <rect x="5" y="5.5" width="3" height="6.5" rx="0.8" />
      <rect x="10" y="3" width="3" height="9" rx="0.8" />
      <rect x="15" y="0" width="3" height="12" rx="0.8" className="opacity-40" />
    </svg>
  )
}

function Battery({ level }: { level: number }) {
  return (
    <span className="relative inline-flex h-[10px] w-[21px] items-center rounded-[3px] border border-white/45 p-[1.5px]">
      <span className="h-full rounded-[1.5px] bg-white transition-[width] duration-700" style={{ width: `${level}%` }} />
      <span className="absolute -right-[3px] h-[4px] w-[1.5px] rounded-r bg-white/45" />
    </span>
  )
}

function Phone({ host, onHost }: { host: number; onHost: (h: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const rows = HOSTS[host].rows

  const [status, setStatus] = useState<Status[]>(['running', 'running', 'done'])
  const [prog, setProg] = useState([0.34, 0.58, 1])
  const [sheet, setSheet] = useState(false)
  const [press, setPress] = useState<'approve' | 'deny' | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; ok: boolean } | null>(null)
  const [island, setIsland] = useState(false)
  const [term, setTerm] = useState<number | null>(null)
  const [termLines, setTermLines] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const [battery, setBattery] = useState(82)
  const decision = useRef<'approve' | 'deny' | null>(null)
  const hostRef = useRef(host)
  const termRef = useRef<number | null>(null)

  useEffect(() => {
    hostRef.current = host
  }, [host])
  useEffect(() => {
    termRef.current = term
  }, [term])

  // clock + battery
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date())
      setBattery((b) => (b <= 41 ? 82 : b - 1))
    }, 15000)
    return () => clearInterval(id)
  }, [])

  // progress ticker for running rows + terminal streaming
  useEffect(() => {
    if (!inView || reduced) return
    const id = setInterval(() => {
      setProg((p) => p.map((v, i) => (status[i] === 'running' ? Math.min(0.96, v + 0.012 + Math.random() * 0.02) : status[i] === 'done' ? 1 : v)))
      setTermLines((n) => n + 1)
    }, 420)
    return () => clearInterval(id)
  }, [inView, reduced, status])

  useLoop(inView, !reduced, async ({ sleep }) => {
    setStatus(['running', 'running', 'done'])
    setProg([0.18, 0.42, 1])
    setSheet(false)
    await sleep(1600)
    setIsland(true)
    await sleep(2200)
    setIsland(false)
    setStatus(['running', 'needs-you', 'done'])
    await sleep(900)
    if (termRef.current === null) {
      decision.current = null
      setSheet(true)
      // wait for the visitor; approve on their behalf if they don't touch it
      for (let w = 0; w < 14 && !decision.current; w++) await sleep(250)
      const d = decision.current ?? 'approve'
      if (!decision.current) {
        setPress('approve')
        await sleep(260)
        setPress(null)
      }
      setSheet(false)
      setToast({ id: Date.now(), text: d === 'approve' ? 'Approved · pushing' : 'Denied · agent notified', ok: d === 'approve' })
      setStatus(d === 'approve' ? ['running', 'running', 'done'] : ['running', 'failed', 'done'])
      await sleep(1800)
      setToast(null)
    }
    await sleep(1200)
    setStatus((s) => ['done', s[1] === 'failed' ? 'failed' : 'running', 'done'])
    await sleep(1600)
    setStatus((s) => ['done', s[1] === 'failed' ? 'failed' : 'done', 'done'])
    await sleep(2200)
    // drift to the next host unless the visitor is reading a terminal
    if (termRef.current === null) onHost((hostRef.current + 1) % HOSTS.length)
    await sleep(300)
  })

  const decide = (d: 'approve' | 'deny') => {
    decision.current = d
    setPress(d)
    setTimeout(() => setPress(null), 220)
  }

  const openTerm = (i: number) => {
    setTermLines(1)
    setTerm(i)
  }

  // ---- 3D tilt + glare
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [9, -9]), { stiffness: 140, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 140, damping: 18 })
  const gx = useTransform(mx, [0, 1], ['20%', '80%'])
  const gy = useTransform(my, [0, 1], ['10%', '90%'])
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.13), transparent 45%)`
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width)
    my.set((e.clientY - r.top) / r.height)
  }
  const onLeave = () => {
    mx.set(0.5)
    my.set(0.5)
  }

  const running = status.filter((s) => s === 'running').length
  const avg = Math.round((prog.reduce((a, b) => a + b, 0) / prog.length) * 100)
  const termRow = term !== null ? rows[term] : null

  return (
    <div ref={ref} className="relative mx-auto w-[262px] [perspective:1200px] sm:w-[280px]" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="absolute -inset-12 rounded-full bg-[radial-gradient(closest-side,rgba(169,191,223,0.14),transparent)]" aria-hidden="true" />
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} className="relative">
        {/* side buttons */}
        <span className="absolute top-[96px] -left-[3px] h-7 w-[3px] rounded-l bg-[linear-gradient(90deg,#3b3f46,#8a9099)]" />
        <span className="absolute top-[140px] -left-[3px] h-12 w-[3px] rounded-l bg-[linear-gradient(90deg,#3b3f46,#8a9099)]" />
        <span className="absolute top-[196px] -left-[3px] h-12 w-[3px] rounded-l bg-[linear-gradient(90deg,#3b3f46,#8a9099)]" />
        <span className="absolute top-[150px] -right-[3px] h-16 w-[3px] rounded-r bg-[linear-gradient(270deg,#3b3f46,#8a9099)]" />

        {/* titanium frame */}
        <div className="relative rounded-[50px] bg-[linear-gradient(135deg,#9aa0a8,#3c4047_18%,#c9cdd3_40%,#4a4e55_62%,#a7acb4_85%,#5b6068)] p-[2.5px] shadow-[0_60px_120px_-40px_rgba(0,0,0,1),0_0_0_1px_rgba(255,255,255,0.05)]">
          <div className="rounded-[48px] bg-black p-[7px]">
            <div className="relative h-[560px] overflow-hidden rounded-[41px] bg-[radial-gradient(120%_60%_at_50%_0%,#12151b,#000_60%)]">
              {/* Dynamic island */}
              <motion.button
                type="button"
                onClick={() => setIsland((v) => !v)}
                aria-label="Toggle live activity"
                layout
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className={`absolute top-2.5 left-1/2 z-30 -translate-x-1/2 overflow-hidden bg-black text-left shadow-[0_0_0_1px_rgba(255,255,255,0.04)] ${
                  island ? 'w-[228px] rounded-[26px] px-3.5 py-3' : 'h-[26px] w-[92px] rounded-full'
                }`}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {island ? (
                    <motion.div
                      key="open"
                      initial={{ opacity: 0, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, filter: 'blur(6px)' }}
                      transition={{ duration: 0.25 }}
                    >
                      <div className="flex items-center gap-2">
                        <img src="/assets/vshu-mark.webp" alt="" className="size-5 rounded-md" width={20} height={20} />
                        <span className="text-[11.5px] font-medium text-white">
                          {running} agent{running === 1 ? '' : 's'} running
                        </span>
                        <span className="ml-auto font-mono text-[11px] text-accent-hi">{avg}%</span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                        <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,#8fa3c4,#fff)]" animate={{ width: `${avg}%` }} />
                      </div>
                      <p className="mt-1.5 truncate font-mono text-[9.5px] text-faint">{HOSTS[host].short} · {rows[0].branch}</p>
                    </motion.div>
                  ) : (
                    <motion.div key="closed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full items-center justify-end gap-1.5 px-2.5">
                      {running > 0 && <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>

              {/* status bar */}
              <div className="flex items-center justify-between px-7 pt-3.5 text-[11.5px] font-semibold text-white">
                <span className="tabular-nums">
                  {pad(now.getHours() % 12 || 12)}:{pad(now.getMinutes())}
                </span>
                <span className="flex items-center gap-1.5">
                  <Signal />
                  <span className="text-[9.5px] font-medium">5G</span>
                  <Battery level={battery} />
                </span>
              </div>

              <div className="px-4 pt-9">
                <div className="flex items-center gap-2">
                  <img src="/assets/vshu-mark.webp" alt="" className="size-6 rounded-md" width={24} height={24} />
                  <span className="font-display text-[22px] font-semibold text-white">Worktrees</span>
                </div>
                <div className="mt-2 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {HOSTS.map((h, i) => (
                    <button
                      key={h.name}
                      type="button"
                      onClick={() => onHost(i)}
                      className={`relative shrink-0 rounded-full px-2.5 py-1 font-mono text-[9.5px] transition-colors ${
                        i === host ? 'text-black' : 'text-faint hover:text-white'
                      }`}
                    >
                      {i === host && <motion.span layoutId="rm-host-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                      <span className="relative">{h.short.split(' · ')[0]}</span>
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.ul
                    key={host}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-3 grid gap-2"
                  >
                    {rows.map((r, i) => (
                      <li key={r.branch}>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => openTerm(i)}
                          className={`w-full rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                            status[i] === 'needs-you' ? 'border-warn/40 bg-warn/[0.06]' : 'border-line bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <AgentGlyph agent={r.agent} className="size-4" />
                            <span className="truncate text-[12.5px] font-medium text-white">{r.branch}</span>
                            <span className="ml-auto font-mono text-[9px] text-faint">›</span>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="font-mono text-[10px] text-faint">{HOSTS[host].short}</span>
                            <StatusChip status={status[i]} />
                          </div>
                          <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
                            <motion.div
                              className={`relative h-full overflow-hidden rounded-full ${status[i] === 'failed' ? 'bg-bad' : status[i] === 'needs-you' ? 'bg-warn' : 'bg-[linear-gradient(90deg,#6f83a6,#dfe6f2)]'}`}
                              animate={{ width: `${Math.round(prog[i] * 100)}%` }}
                              transition={{ duration: 0.4, ease: 'easeOut' }}
                            >
                              {status[i] === 'running' && <span className="absolute inset-0 animate-[bar-shine_1.6s_linear_infinite] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.7),transparent)] bg-[length:50%_100%] bg-no-repeat" />}
                            </motion.div>
                          </div>
                        </motion.button>
                      </li>
                    ))}
                  </motion.ul>
                </AnimatePresence>
                <p className="mt-3 text-center font-mono text-[9.5px] text-faint">tap a worktree for live scrollback</p>
              </div>

              {/* terminal scrollback sheet */}
              <AnimatePresence>
                {termRow && (
                  <motion.div
                    key="term"
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', stiffness: 300, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 z-20 h-[78%] rounded-t-[28px] border-t border-line-strong bg-[#0a0b0d] px-4 pt-3"
                  >
                    <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-white/20" />
                    <div className="flex items-center gap-2">
                      <AgentGlyph agent={termRow.agent} className="size-4" />
                      <span className="truncate text-[12px] font-medium text-white">{termRow.branch}</span>
                      <button type="button" onClick={() => setTerm(null)} className="ml-auto rounded-full border border-line px-2.5 py-0.5 text-[10.5px] text-dim hover:text-white">
                        Done
                      </button>
                    </div>
                    <div className="mt-3 h-[calc(100%-6.5rem)] overflow-hidden rounded-xl bg-black p-3 font-mono text-[10.5px] leading-[1.65]">
                      {Array.from({ length: Math.min(termLines, 40) }, (_, k) => {
                        const line = termRow.log[k % termRow.log.length]
                        const tone = line.startsWith('✓') ? 'text-accent-hi' : line.startsWith('✗') ? 'text-bad' : line.startsWith('?') ? 'text-warn' : line.startsWith('$') ? 'text-white' : 'text-dim'
                        return (
                          <motion.div key={k} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={`truncate ${tone}`}>
                            {line}
                          </motion.div>
                        )
                      }).slice(-9)}
                      <span className="inline-block h-3 w-1.5 animate-blink bg-white/80 align-middle" />
                    </div>
                    <div className="mt-2 flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] text-faint">
                      <span className="text-accent">›</span> send input to the agent…
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* approval sheet */}
              <motion.div
                initial={false}
                animate={{ y: sheet ? 0 : '115%' }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="absolute inset-x-2 bottom-2 z-20 rounded-[32px] border border-line-strong bg-[#111215]/95 p-5 backdrop-blur"
              >
                <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-white/20" />
                <div className="flex items-center gap-2 text-[12px] text-dim">
                  <AgentGlyph agent={rows[1].agent} className="size-4" />
                  {rows[1].agent.toLowerCase()} wants to run
                </div>
                <div className="mt-2.5 rounded-xl bg-black px-3 py-2.5 font-mono text-[11px] text-white">git push origin {rows[1].branch}</div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <motion.button
                    type="button"
                    onClick={() => decide('deny')}
                    animate={{ scale: press === 'deny' ? 0.9 : 1 }}
                    className="grid h-10 place-items-center rounded-full border border-line text-[13px] text-dim hover:text-white"
                  >
                    Deny
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => decide('approve')}
                    animate={{ scale: press === 'approve' ? 0.9 : 1 }}
                    className="relative grid h-10 place-items-center rounded-full bg-white text-[13px] font-medium text-black"
                  >
                    Approve
                    {press === 'approve' && <span className="absolute size-10 animate-ping rounded-full bg-black/20 [animation-iteration-count:1]" />}
                  </motion.button>
                </div>
              </motion.div>

              {/* toast */}
              <AnimatePresence>
                {toast && (
                  <motion.div
                    key={toast.id}
                    initial={{ y: -40, opacity: 0, scale: 0.9 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: -30, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className={`absolute top-12 left-1/2 z-40 -translate-x-1/2 rounded-full border px-3.5 py-1.5 text-[11px] whitespace-nowrap backdrop-blur ${
                      toast.ok ? 'border-white/15 bg-white/10 text-white' : 'border-bad/40 bg-bad/15 text-bad'
                    }`}
                  >
                    {toast.text}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* home indicator */}
              <span className="absolute bottom-2 left-1/2 z-30 h-1 w-28 -translate-x-1/2 rounded-full bg-white/50" />
              {/* glass glare */}
              <motion.div className="pointer-events-none absolute inset-0 z-40 rounded-[41px]" style={{ background: glare }} aria-hidden="true" />
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export function Remote() {
  const [host, setHost] = useState(0)
  const list = [...HOSTS, PHONE_HOST]

  return (
    <section id="remote" className="relative overflow-x-clip py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="06"
          label="Remote & mobile"
          title={
            <>
              Walk away. <span className="text-dim">The agents keep going.</span>
            </>
          }
          lede="Put worktrees on this machine, in WSL, on an SSH host or on an always-on Vshu server. Pair your phone to see every agent at once and answer the one that's waiting on you."
        />

        <div className="grid grid-cols-1 items-center gap-10 sm:gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Phone host={host} onHost={setHost} />
          </div>
          <Reveal className="lg:col-span-7">
            <h3 className="mb-4 font-mono text-[11px] tracking-[0.12em] text-faint uppercase">Where a worktree can live · click to view on the phone</h3>
            <ul className="border-t border-line">
              {list.map((h, i) => {
                const isPhone = i === HOSTS.length
                const on = i === host
                return (
                  <li key={h.name} className="relative border-b border-line">
                    {on && <motion.span layoutId="rm-host-rail" className="absolute inset-y-0 left-0 w-full bg-[linear-gradient(90deg,rgba(169,191,223,0.08),transparent_70%)]" transition={{ type: 'spring', stiffness: 300, damping: 32 }} />}
                    {on && <motion.span layoutId="rm-host-bar" className="absolute inset-y-3 left-0 w-[2px] rounded-full bg-accent" transition={{ type: 'spring', stiffness: 300, damping: 32 }} />}
                    <button
                      type="button"
                      disabled={isPhone}
                      onClick={() => setHost(i)}
                      className="relative grid w-full gap-1 py-5 pl-4 text-left transition-colors enabled:hover:bg-white/[0.02] sm:grid-cols-[15.5rem_1fr] sm:gap-6"
                    >
                      <span className={`flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-[19px] font-medium transition-colors ${on || isPhone ? 'text-white' : 'text-dim'}`}>
                        {h.name}
                        {h.tag && <span className="rounded-full border border-line px-1.5 py-0.5 font-mono text-[9.5px] tracking-wide text-faint uppercase">{h.tag}</span>}
                        {isPhone && (
                          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-accent-hi">
                            <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" /> paired
                          </span>
                        )}
                      </span>
                      <span className="text-[14.5px] leading-relaxed text-dim">{h.desc}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
