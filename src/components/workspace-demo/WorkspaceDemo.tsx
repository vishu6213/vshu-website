import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../../lib/motion'
import { MockWindow, type Reg } from './MockWindow'
import {
  FEATURES,
  FINAL,
  NEW_WORKTREES,
  SCRIPTS,
  STAGE_H,
  STAGE_W,
  START,
  type Cursor,
  type CursorName,
  type Demo,
  type Feature,
  type Status,
} from './model'

const CURSOR_STYLE: Record<CursorName, { fill: string; label: string; chip: string }> = {
  you: { fill: '#ffffff', label: 'you', chip: 'border border-white/25 bg-zinc-950/95 text-white' },
  claude: { fill: '#e8956b', label: 'claude', chip: 'border border-black/20 bg-[#e8956b] text-zinc-950' },
  codex: { fill: '#a9bfdf', label: 'codex', chip: 'border border-black/20 bg-accent-hi text-zinc-950' },
}

function CursorView({ name, c, scale }: { name: CursorName; c: Cursor; scale: number }) {
  const s = CURSOR_STYLE[name]
  const clicking = c.click > 0
  return (
    <div
      className={`pointer-events-none absolute top-0 left-0 z-30 transition-[transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        c.on ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transform: `translate3d(${c.x * scale}px, ${c.y * scale}px, 0)` }}
      aria-hidden="true"
    >
      {clicking && (
        <span
          key={c.click}
          className="absolute -top-3.5 -left-3.5 size-7 animate-ping rounded-full [animation-iteration-count:1]"
          style={{ background: `${s.fill}66` }}
        />
      )}
      <svg width="17" height="19" viewBox="0 0 18 20" className="drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]">
        <path d="M1 1l6.2 17 2.4-7.1L16.7 8.4 1 1z" fill={s.fill} stroke="#0b0b0c" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <span
        className={`absolute top-3.5 left-3 flex items-center gap-1 rounded-full px-2 py-px font-mono text-[9.5px] whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.55)] ${s.chip}`}
      >
        <strong>{s.label}</strong>
        {c.action && <span className="opacity-80">· {c.action}</span>}
      </span>
    </div>
  )
}

function Features({ d, live, onSelectFeature }: { d: Demo; live: boolean; onSelectFeature: (f: Feature) => void }) {
  const now = FEATURES.find((f) => f.key === d.feature) ?? FEATURES[0]
  const idx = FEATURES.findIndex((f) => f.key === now.key)
  const pct = ((idx + 1) / FEATURES.length) * 100
  const actorStyle = CURSOR_STYLE[now.actor]

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-line bg-line">
      {/* Live Demo Video Timeline Progress Bar synced to cursor */}
      <div className="h-[2px] w-full bg-white/[0.04]">
        <motion.div
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="h-full bg-gradient-to-r from-white/50 via-accent-hi to-white"
        />
      </div>

      <div className="grid gap-px lg:grid-cols-12">
        <div className="bg-black p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] tracking-[0.14em] text-faint">
            <span className="flex items-center gap-2">
              <span className={`size-1.5 rounded-full ${live ? 'animate-pulse-dot bg-accent-hi' : 'bg-white/30'}`} />
              LIVE DEMO · {now.step} / 0{FEATURES.length}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] tracking-normal font-medium ${actorStyle.chip}`}>
              {actorStyle.label}
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={now.key}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <h3 className="mt-3.5 font-display text-[clamp(1.45rem,2.5vw,2.1rem)] leading-tight font-semibold text-white">
                {now.title}
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-dim">{now.body}</p>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-accent-hi">
                <span>→</span>
                <span>{now.action}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <ul className="flex flex-wrap content-start gap-1.5 bg-black p-5 lg:col-span-7">
          {FEATURES.map((f) => {
            const active = f.key === now.key
            const seen = d.seen.includes(f.key)
            return (
              <li key={f.key}>
                <button
                  type="button"
                  onClick={() => onSelectFeature(f.key)}
                  className={`relative flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] transition-[color,border-color,background-color,box-shadow] duration-150 ${
                    active
                      ? 'border-accent/80 bg-accent/15 text-white shadow-[0_0_24px_-4px_rgba(169,191,223,0.75)]'
                      : seen
                        ? 'border-line-strong text-fg hover:border-white/30'
                        : 'border-line text-faint hover:border-white/20 hover:text-zinc-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="workspace-demo-feature-pill"
                      className="pointer-events-none absolute inset-0 rounded-full border border-white/35"
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  <span
                    className={`size-1.5 rounded-full ${active ? 'animate-pulse-dot bg-accent-hi' : seen ? 'bg-[#7fd1a4]' : 'bg-white/20'}`}
                  />
                  <span className="font-mono text-[10px] opacity-55">{f.step}</span>
                  <span>{f.title}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export function WorkspaceDemo() {
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const targets = useRef<Record<string, HTMLElement | null>>({})
  const glass = useSpecular<HTMLDivElement>()
  const inView = useInView(wrap)
  const reduced = useReduced()
  const [d, setD] = useState<Demo>(reduced ? FINAL : START)
  const [scale, setScale] = useState(1)
  const ids = useRef(1000)

  const reg: Reg = useCallback((key) => (el) => {
    targets.current[key] = el
  }, [])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / STAGE_W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useLoop(inView, !reduced, async ({ sleep }) => {
    const set = (patch: Partial<Demo>) => setD((s) => ({ ...s, ...patch }))
    const show = (f: Feature) => setD((s) => ({ ...s, feature: f, seen: s.seen.includes(f) ? s.seen : [...s.seen, f] }))
    const status = (branch: string, st: Status) =>
      setD((s) => ({ ...s, worktrees: s.worktrees.map((w) => (w.branch === branch ? { ...w, status: st } : w)) }))
    const cursor = (name: CursorName, patch: Partial<Cursor>) =>
      setD((s) => ({ ...s, cursors: { ...s.cursors, [name]: { ...s.cursors[name], ...patch } } }))

    const move = async (name: CursorName, key: string, action = '', fx = 0.5, fy = 0.55) => {
      const el = targets.current[key]
      const st = stage.current
      if (!el || !st) return
      const p = st.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const k = p.width / STAGE_W || 1
      cursor(name, { on: true, x: (r.left - p.left + r.width * fx) / k, y: (r.top - p.top + r.height * fy) / k, action })
      await sleep(270)
    }

    const click = async (name: CursorName) => {
      setD((s) => ({ ...s, cursors: { ...s.cursors, [name]: { ...s.cursors[name], click: s.cursors[name].click + 1 } } }))
      await sleep(120)
    }

    const stream = async (branch: string, upTo: number, gap: number) => {
      const script = SCRIPTS[branch]
      for (let i = 0; i < upTo; i++) {
        const [text, tone] = script[i]
        setD((s) => ({
          ...s,
          panes: s.panes.map((p) =>
            p.id === branch && !p.lines.some((l) => l.text === text) ? { ...p, lines: [...p.lines, { id: ++ids.current, text, tone }] } : p,
          ),
        }))
        await sleep(gap)
      }
    }

    const bg = (p: Promise<void>) => {
      p.catch(() => undefined)
    }

    const typeComposer = async (text: string) => {
      for (let i = 1; i <= text.length; i += 2) {
        set({ composerText: text.slice(0, i) })
        await sleep(20)
      }
      set({ composerText: text })
    }

    const typeBrowser = async (key: 'email' | 'pass', text: string) => {
      for (let i = 1; i <= text.length; i++) {
        setD((s) => ({ ...s, browser: { ...s.browser, [key]: text.slice(0, i) } }))
        await sleep(20)
      }
    }

    setD((s) => ({
      ...START,
      seen: [],
      cursors: { you: { ...s.cursors.you, on: false }, claude: START.cursors.claude, codex: START.cursors.codex },
    }))
    await sleep(320)

    // 1. Worktree per task + fast prompt typing in composer.
    show('worktrees')
    await move('you', 'new-wt', 'new worktree')
    await click('you')
    const first = NEW_WORKTREES[0]
    setD((s) => ({
      ...s,
      worktrees: [...s.worktrees, { branch: first.branch, agent: first.agent, status: first.status }],
      active: 1,
      panes: [{ id: first.branch, agent: first.agent, branch: first.branch, kind: first.kind, lines: [] }],
    }))
    await sleep(160)
    await move('you', 'composer', 'type task')
    await click('you')
    await typeComposer('Fix the failing VAT test in @src/cart/vat.ts & split workers')
    await move('you', 'chat-send', 'dispatch')
    await click('you')
    set({ composerText: '' })
    bg(stream('feat/checkout-vat', 3, 240))

    // 2. Parallel multi-agent task split (rapidly spawn Codex & OpenCode).
    show('parallel')
    for (const w of NEW_WORKTREES.slice(1)) {
      await move('you', 'new-wt', `spawn ${w.agent}`)
      await click('you')
      setD((s) => ({
        ...s,
        worktrees: [...s.worktrees, { branch: w.branch, agent: w.agent, status: w.status }],
        active: s.worktrees.length,
        panes: [...s.panes, { id: w.branch, agent: w.agent, branch: w.branch, kind: w.kind, lines: [] }],
      }))
    }
    bg(stream('fix/pty-resize', 3, 220))
    bg(stream('chore/vite-8', 3, 260))

    // 3. Split panes AND split terminal PTYs side-by-side.
    show('split')
    await move('you', 'split', 'split workspace')
    await click('you')
    setD((s) => ({
      ...s,
      split: true,
      panes: [...s.panes, { id: 'browser', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'browser', lines: [] }],
    }))
    await sleep(220)
    await move('you', 'split-term', 'split terminal')
    await click('you')
    set({ splitTerminal: true })
    cursor('you', { on: false })
    await sleep(240)

    // 4. Built-in Chromium browser + live multi-cursor execution.
    show('browser')
    await Promise.all([
      stream('feat/checkout-vat', 5, 240),
      stream('fix/pty-resize', 5, 260),
      stream('chore/vite-8', 4, 280),
      (async () => {
        await move('claude', 'b-email', 'fill email', 0.3)
        await click('claude')
        await typeBrowser('email', 'qa@acme.dev')
        await move('claude', 'b-pass', 'fill password', 0.3)
        await click('claude')
        await typeBrowser('pass', '••••••••')
        await move('claude', 'b-submit', 'sign in')
        await click('claude')
        setD((s) => ({ ...s, browser: { ...s.browser, signedIn: true } }))
        await sleep(240)
        cursor('claude', { on: false })
      })(),
      (async () => {
        await sleep(220)
        await move('codex', 'pane-fix/pty-resize', 'patch PTY lock', 0.35, 0.55)
        await click('codex')
        await sleep(420)
        await move('codex', 'pane-chore/vite-8', 'check build', 0.6, 0.5)
        await click('codex')
        await sleep(360)
        cursor('codex', { on: false })
      })(),
    ])
    set({ changes: ['src/cart/vat.ts', 'resize-coordinator.ts'] })

    // 5. Needs-you alert & 1-click approve.
    status('fix/pty-resize', 'needs')
    set({ toast: 'needs' })
    show('needs')
    await sleep(240)
    await move('you', 'approve', 'approve migration')
    await click('you')
    set({ toast: null })
    status('fix/pty-resize', 'running')
    bg(stream('fix/pty-resize', 6, 180))
    bg(stream('chore/vite-8', 6, 200))

    // 6. Click CI Fixer Bot card directly to spawn bot/fix-ci.
    show('bots')
    await move('you', 'bot-ci', 'trigger CI bot')
    await click('you')
    set({ botFiring: true })
    await sleep(340)
    setD((s) => ({
      ...s,
      worktrees: [...s.worktrees, { branch: 'bot/fix-ci', agent: 'Claude Code', status: 'running', bot: true }],
    }))
    await stream('feat/checkout-vat', 6, 180)
    status('feat/checkout-vat', 'done')
    status('chore/vite-8', 'done')
    set({ changes: ['src/cart/vat.ts', 'resize-coordinator.ts', 'tsconfig.app.json'] })
    await sleep(300)
    set({ botFiring: false })
    status('fix/pty-resize', 'done')

    // 7. Review diff, pin inline note on line, and merge.
    show('review')
    await move('you', 'review', 'review diff', 0.4)
    await click('you')
    setD((s) => ({
      ...s,
      split: false,
      panes: [...s.panes, { id: 'diff', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'diff', lines: [] }],
    }))
    await sleep(320)
    await move('you', 'diff-line', 'pin inline note', 0.35)
    await click('you')
    set({ diffNote: 'Verified with VAT unit suite — ship it' })
    await sleep(260)
    await move('you', 'merge', 'merge PR')
    await click('you')
    set({ merged: true, toast: 'merged' })
    await sleep(1600)
    cursor('you', { on: false })
    await sleep(350)
  })

  return (
    <div ref={wrap}>
      <div ref={glass} className="glass p-1.5 sm:p-2">
        <div ref={stage} className="relative w-full overflow-hidden rounded-[11px]" style={{ height: STAGE_H * scale }}>
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}
            aria-hidden="true"
          >
            <MockWindow d={d} reg={reg} />
          </div>
          {!reduced &&
            (Object.keys(d.cursors) as CursorName[]).map((name) => (
              <CursorView key={name} name={name} c={d.cursors[name]} scale={scale} />
            ))}
        </div>
      </div>
      <Features
        d={d}
        live={inView && !reduced}
        onSelectFeature={(f) => setD((s) => ({ ...s, feature: f, seen: s.seen.includes(f) ? s.seen : [...s.seen, f] }))}
      />
    </div>
  )
}
