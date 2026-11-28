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
  you: { fill: '#ffffff', label: 'you', chip: 'bg-white text-black' },
  claude: { fill: '#e8956b', label: 'claude', chip: 'bg-[#e8956b] text-black' },
  codex: { fill: '#a9bfdf', label: 'codex', chip: 'bg-accent text-black' },
}

function CursorView({ name, c, scale }: { name: CursorName; c: Cursor; scale: number }) {
  const s = CURSOR_STYLE[name]
  return (
    <div
      className={`pointer-events-none absolute top-0 left-0 z-30 transition-[transform,opacity] duration-[480ms] ease-[cubic-bezier(.45,.05,.2,1)] ${
        c.on ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transform: `translate3d(${c.x * scale}px, ${c.y * scale}px, 0)` }}
      aria-hidden="true"
    >
      {c.click > 0 && (
        <span
          key={c.click}
          className="absolute -top-3 -left-3 size-6 animate-ping rounded-full [animation-iteration-count:1]"
          style={{ background: `${s.fill}55` }}
        />
      )}
      <svg width="16" height="18" viewBox="0 0 18 20" className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]">
        <path d="M1 1l6.2 17 2.4-7.1L16.7 8.4 1 1z" fill={s.fill} stroke="#0b0b0c" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <span className={`absolute top-3.5 left-3 rounded-full px-1.5 py-px font-mono text-[9.5px] whitespace-nowrap shadow ${s.chip}`}>
        {s.label}
      </span>
    </div>
  )
}

function Features({ d, live }: { d: Demo; live: boolean }) {
  const now = FEATURES.find((f) => f.key === d.feature)
  return (
    <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-12">
      <div className="bg-black p-5 lg:col-span-5">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-faint">
          <span className={`size-1.5 rounded-full ${live ? 'animate-pulse-dot bg-accent-hi' : 'bg-white/30'}`} />
          LIVE DEMO
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={now?.key ?? 'idle'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <h3 className="mt-4 font-display text-[clamp(1.5rem,2.6vw,2.2rem)] leading-tight font-semibold text-white">
              {now?.title ?? 'Watch it work'}
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-dim">
              {now?.body ?? 'Three agents, three worktrees, one window. Every move above is a real Vshu feature.'}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
      <ul className="flex flex-wrap content-start gap-2 bg-black p-5 lg:col-span-7">
        {FEATURES.map((f) => {
          const active = f.key === d.feature
          const seen = d.seen.includes(f.key)
          return (
            <li
              key={f.key}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] transition-[color,border-color,background-color,box-shadow] duration-300 ${
                active
                  ? 'border-accent/70 bg-accent/15 text-white shadow-[0_0_28px_-6px_rgba(169,191,223,0.65)]'
                  : seen
                    ? 'border-line-strong text-fg'
                    : 'border-line text-faint'
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${active ? 'animate-pulse-dot bg-accent-hi' : seen ? 'bg-[#7fd1a4]' : 'bg-white/20'}`}
              />
              {f.title}
            </li>
          )
        })}
      </ul>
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
    const move = async (name: CursorName, key: string, fx = 0.5, fy = 0.55) => {
      const el = targets.current[key]
      const st = stage.current
      if (!el || !st) return
      const p = st.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const k = p.width / STAGE_W || 1
      cursor(name, { on: true, x: (r.left - p.left + r.width * fx) / k, y: (r.top - p.top + r.height * fy) / k })
      await sleep(500)
    }
    const click = async (name: CursorName) => {
      setD((s) => ({ ...s, cursors: { ...s.cursors, [name]: { ...s.cursors[name], click: s.cursors[name].click + 1 } } }))
      await sleep(160)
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
    const type = async (key: 'email' | 'pass', text: string) => {
      for (let i = 1; i <= text.length; i++) {
        setD((s) => ({ ...s, browser: { ...s.browser, [key]: text.slice(0, i) } }))
        await sleep(28)
      }
    }

    setD((s) => ({ ...START, seen: [], cursors: { you: { ...s.cursors.you, on: false }, claude: START.cursors.claude, codex: START.cursors.codex } }))
    await sleep(500)

    // 1. Three agents, three worktrees.
    show('parallel')
    for (const w of NEW_WORKTREES) {
      await move('you', 'new-wt')
      await click('you')
      setD((s) => ({
        ...s,
        worktrees: [...s.worktrees, { branch: w.branch, agent: w.agent, status: w.status }],
        active: s.worktrees.length,
        panes: [...s.panes, { id: w.branch, agent: w.agent, branch: w.branch, kind: w.kind, lines: [] }],
      }))
      if (w === NEW_WORKTREES[0]) show('worktrees')
    }
    bg(stream('feat/checkout-vat', 2, 420))
    bg(stream('fix/pty-resize', 2, 380))
    bg(stream('chore/vite-8', 2, 460))

    // 2. Split everything side by side, browser included.
    await move('you', 'split')
    await click('you')
    setD((s) => ({
      ...s,
      split: true,
      panes: [...s.panes, { id: 'browser', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'browser', lines: [] }],
    }))
    show('split')
    cursor('you', { on: false })
    await sleep(700)

    // 3. Everyone works at once; Claude drives the browser.
    show('browser')
    await Promise.all([
      stream('feat/checkout-vat', 5, 520),
      stream('fix/pty-resize', 5, 560),
      stream('chore/vite-8', 4, 600),
      (async () => {
        await move('claude', 'b-email', 0.3)
        await click('claude')
        await type('email', 'qa@acme.dev')
        await move('claude', 'b-pass', 0.3)
        await click('claude')
        await type('pass', '••••••••')
        await move('claude', 'b-submit')
        await click('claude')
        setD((s) => ({ ...s, browser: { ...s.browser, signedIn: true } }))
        await sleep(300)
        cursor('claude', { on: false })
      })(),
      (async () => {
        await sleep(400)
        await move('codex', 'pane-fix/pty-resize', 0.35, 0.55)
        await click('codex')
        await sleep(900)
        await move('codex', 'pane-chore/vite-8', 0.6, 0.5)
        await click('codex')
        await sleep(900)
        cursor('codex', { on: false })
      })(),
    ])
    set({ changes: ['src/cart/vat.ts', 'resize-coordinator.ts'] })

    // 4. Codex needs you.
    status('fix/pty-resize', 'needs')
    set({ toast: 'needs' })
    show('needs')
    await sleep(500)
    await move('you', 'approve')
    await click('you')
    set({ toast: null })
    status('fix/pty-resize', 'running')
    bg(stream('fix/pty-resize', 6, 300))
    bg(stream('chore/vite-8', 6, 350))

    // 5. A bot picks up a failing CI run on its own.
    await sleep(300)
    set({ botFiring: true })
    show('bots')
    await sleep(800)
    setD((s) => ({
      ...s,
      worktrees: [...s.worktrees, { branch: 'bot/fix-ci', agent: 'Claude Code', status: 'running', bot: true }],
    }))
    await stream('feat/checkout-vat', 6, 250)
    status('feat/checkout-vat', 'done')
    status('chore/vite-8', 'done')
    set({ changes: ['src/cart/vat.ts', 'resize-coordinator.ts', 'tsconfig.app.json'] })
    await sleep(500)
    set({ botFiring: false })
    status('fix/pty-resize', 'done')

    // 6. Review the diff, merge.
    show('review')
    await move('you', 'review', 0.4)
    await click('you')
    setD((s) => ({
      ...s,
      split: false,
      panes: [...s.panes, { id: 'diff', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'diff', lines: [] }],
    }))
    await sleep(700)
    await move('you', 'merge')
    await click('you')
    set({ merged: true, toast: 'merged' })
    await sleep(2200)
    setD((s) => ({ ...s, cursors: { ...s.cursors, you: { ...s.cursors.you, on: false } } }))
    await sleep(600)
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
      <Features d={d} live={inView && !reduced} />
    </div>
  )
}
