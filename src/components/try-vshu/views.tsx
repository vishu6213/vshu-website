import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CircleDot,
  File as FileIcon,
  Folder,
  GitPullRequest,
  Lock,
  LoaderCircle,
  Play,
  Plus,
  RotateCw,
  Star,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { AGENTS, type AgentId, EASE } from './data'
import { AgentMark, Toggle } from './parts'
import { MobilePair } from './settings'

/* ------------------------------------------------------------ browser tab */

const REPO_FILES = [
  ['.github/workflows', 'ci: cache pnpm store', '2 days ago', true],
  ['src', 'fix(cart): round VAT per line', '3 hours ago', true],
  ['tests', 'test: cover DE VAT', '3 hours ago', true],
  ['package.json', 'chore: bump vite', 'last week', false],
  ['README.md', 'docs: setup steps', 'last month', false],
  ['vite.config.ts', 'build: enable sourcemaps', 'last month', false],
] as const

export function BrowserPane({ url, onNavigate }: { url: string; onNavigate: (u: string) => void }) {
  const [draft, setDraft] = useState(url)
  const [loading, setLoading] = useState(0)
  const [history, setHistory] = useState<string[]>([url])
  const [idx, setIdx] = useState(0)
  const [starred, setStarred] = useState(false)

  const go = (u: string, push = true) => {
    const clean = u.trim() || 'about:blank'
    const full = /^[a-z]+:\/\//.test(clean) || clean.startsWith('about:') ? clean : `https://${clean}`
    setDraft(full)
    onNavigate(full)
    setLoading((n) => n + 1)
    if (push) {
      setHistory((h) => [...h.slice(0, idx + 1), full])
      setIdx((i) => i + 1)
    }
  }

  const isRepo = /github\.com\/acme\/acme-web\/?$/.test(url)
  const isPulls = /github\.com\/acme\/acme-web\/pulls/.test(url)

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0d1117]">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-white/[0.07] bg-[#0b0c0e] px-2">
        <NavBtn label="Back" disabled={idx === 0} onClick={() => (setIdx(idx - 1), go(history[idx - 1], false))}>
          <ArrowLeft className="size-3.5" />
        </NavBtn>
        <NavBtn label="Forward" disabled={idx >= history.length - 1} onClick={() => (setIdx(idx + 1), go(history[idx + 1], false))}>
          <ArrowRight className="size-3.5" />
        </NavBtn>
        <NavBtn label="Reload" onClick={() => go(url, false)}>
          <RotateCw className="size-3.5" />
        </NavBtn>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            go(draft)
          }}
          className="ml-1 flex h-7 min-w-0 flex-1 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 focus-within:border-white/25"
        >
          <Lock className="size-3 shrink-0 text-[#8b8f98]" />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.currentTarget.select()} aria-label="Address" className="w-full min-w-0 bg-transparent font-mono text-[11.5px] text-[#c9ccd3] outline-none" />
        </form>
      </div>
      <div className="relative h-0.5 shrink-0">
        <AnimatePresence>
          {loading > 0 && (
            <motion.span
              key={loading}
              initial={{ width: '0%', opacity: 1 }}
              animate={{ width: '100%', opacity: [1, 1, 0] }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="absolute inset-y-0 left-0 bg-sky-400"
            />
          )}
        </AnimatePresence>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
        <AnimatePresence mode="wait">
          <motion.div key={url + loading} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, delay: 0.15 }} className="px-5 py-5 text-[#c9d1d9]">
            {isRepo || isPulls ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-[15px]">
                  <BookOpen className="size-4 text-[#8b949e]" />
                  <span className="text-sky-400">acme</span>/<span className="font-semibold text-sky-400">acme-web</span>
                  <span className="rounded-full border border-[#30363d] px-2 text-[11px] text-[#8b949e]">Public</span>
                  <button
                    type="button"
                    onClick={() => setStarred((s) => !s)}
                    className="ml-auto flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-[#30363d] bg-[#21262d] px-2.5 text-[12px] transition hover:bg-[#30363d]"
                  >
                    <motion.span animate={starred ? { scale: [1, 1.4, 1], rotate: [0, 20, 0] } : {}}>
                      <Star className={`size-3.5 ${starred ? 'fill-amber-300 text-amber-300' : ''}`} />
                    </motion.span>
                    {starred ? 'Starred' : 'Star'} <span className="rounded-full bg-white/10 px-1.5">{starred ? 129 : 128}</span>
                  </button>
                </div>
                <div className="mt-4 flex gap-4 border-b border-[#30363d] text-[12.5px]">
                  {[
                    ['Code', 'https://github.com/acme/acme-web'],
                    ['Pull requests 3', 'https://github.com/acme/acme-web/pulls'],
                  ].map(([l, u]) => (
                    <button key={l} type="button" onClick={() => go(u)} className={`relative cursor-pointer pb-2 ${url === u ? 'text-white' : 'text-[#8b949e] hover:text-white'}`}>
                      {l}
                      {url === u && <motion.span layoutId="gh-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded bg-[#f78166]" />}
                    </button>
                  ))}
                </div>
                {isRepo ? (
                  <div className="mt-4 overflow-hidden rounded-md border border-[#30363d]">
                    <div className="flex items-center gap-2 bg-[#161b22] px-3 py-2 text-[12px]">
                      <AgentMark agent="claude" className="size-4" />
                      <span className="font-semibold text-white">claude-code</span>
                      <span className="truncate text-[#8b949e]">fix(cart): round VAT per line</span>
                      <span className="ml-auto shrink-0 font-mono text-[11px] text-[#8b949e]">a3f9c21</span>
                    </div>
                    {REPO_FILES.map(([name, msg, when, dir], i) => (
                      <motion.div key={name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.04 }} className="flex items-center gap-2.5 border-t border-[#30363d] px-3 py-2 text-[12.5px] hover:bg-[#161b22]">
                        {dir ? <Folder className="size-3.5 shrink-0 fill-[#7d8590] text-[#7d8590]" /> : <FileIcon className="size-3.5 shrink-0 text-[#7d8590]" />}
                        <span className="w-32 shrink-0 truncate text-white sm:w-40">{name}</span>
                        <span className="hidden min-w-0 flex-1 truncate text-[#8b949e] sm:block">{msg}</span>
                        <span className="ml-auto shrink-0 text-[11.5px] text-[#8b949e]">{when}</span>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 overflow-hidden rounded-md border border-[#30363d]">
                    {[
                      ['fix(cart): round VAT per line', 'feat/checkout-vat', 'claude'],
                      ['a11y: label header nav', 'fix/header-a11y', 'codex'],
                      ['test: cart e2e happy path', 'test/cart-e2e', 'gemini'],
                    ].map(([t, b, a], i) => (
                      <motion.div key={t} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.06 }} className="flex items-start gap-2.5 border-t border-[#30363d] px-3 py-2.5 first:border-t-0 hover:bg-[#161b22]">
                        <GitPullRequest className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-white">{t}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#8b949e]">
                            <AgentMark agent={a as AgentId} className="size-3" /> {b} · opened by {AGENTS[a as AgentId].name}
                          </p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="grid min-h-[300px] place-items-center text-center">
                <div>
                  <p className="font-mono text-[12px] text-[#8b949e]">{url}</p>
                  <p className="mt-3 text-[15px] font-semibold text-white">This is a simulated browser</p>
                  <p className="mt-1 text-[12.5px] text-[#8b949e]">In the app this is a real Chromium tab your agents can drive.</p>
                  <button type="button" onClick={() => go('https://github.com/acme/acme-web')} className="mt-4 cursor-pointer rounded-md border border-[#30363d] bg-[#21262d] px-3 py-1.5 text-[12px] text-white transition hover:bg-[#30363d]">
                    Open acme/acme-web
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function NavBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-7 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition hover:bg-white/[0.07] hover:text-white disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent">
      {children}
    </button>
  )
}

/* --------------------------------------------------------------- full views */

function ViewShell({ title, sub, action, children }: { title: string; sub: string; action?: ReactNode; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: EASE }} className="absolute inset-0 overflow-y-auto p-2 [scrollbar-width:thin]">
      <div className="min-h-full rounded-xl border border-white/[0.08] bg-[#08090a] px-4 py-5 sm:px-8 sm:py-7">
        <div className="mx-auto max-w-[760px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-display text-[22px] font-semibold text-white">{title}</h3>
              <p className="mt-1 text-[12.5px] text-[#8b8f98]">{sub}</p>
            </div>
            {action}
          </div>
          {children}
        </div>
      </div>
    </motion.div>
  )
}

export type TaskRow = { branch: string; agent?: AgentId; status: 'idle' | 'running' | 'done'; task?: string }

export function TasksView({ worktrees, onOpen }: { worktrees: TaskRow[]; onOpen: (branch: string) => void }) {
  const cols = [
    { id: 'running', label: 'Running', dot: 'bg-sky-400' },
    { id: 'idle', label: 'Ready', dot: 'bg-white/40' },
    { id: 'done', label: 'Needs review', dot: 'bg-emerald-400' },
  ] as const
  const linear = [
    { branch: 'ACME-142', task: 'Fix VAT rounding on checkout', status: 'idle' as const },
    { branch: 'ACME-139', task: 'Header nav keyboard a11y', status: 'idle' as const },
  ]
  return (
    <ViewShell title="Tasks" sub="Every agent task across your worktrees — plus tickets synced from Linear & GitHub.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cols.map((c) => {
          const items = [...worktrees.filter((w) => w.branch !== 'main' || w.agent), ...(c.id === 'idle' ? linear : [])].filter((w) => w.status === c.id)
          return (
            <div key={c.id} className="rounded-xl border border-white/[0.07] bg-white/[0.015] p-2.5">
              <p className="mb-2 flex items-center gap-2 px-1 text-[12px] font-medium text-[#c9ccd3]">
                <span className={`size-1.5 rounded-full ${c.dot} ${c.id === 'running' ? 'animate-pulse-dot' : ''}`} /> {c.label}
                <span className="ml-auto font-mono text-[10.5px] text-[#6b6f78]">{items.length}</span>
              </p>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {items.map((w) => (
                    <motion.button
                      layout
                      key={w.branch}
                      type="button"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      whileHover={{ y: -2 }}
                      onClick={() => onOpen(w.branch)}
                      className="block w-full cursor-pointer rounded-lg border border-white/[0.08] bg-[#111215] p-2.5 text-left transition-colors hover:border-white/20"
                    >
                      <p className="truncate text-[12.5px] text-white">{w.task ?? 'Agent session'}</p>
                      <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#8b8f98]">
                        {'agent' in w && w.agent ? <AgentMark agent={w.agent} className="size-3" /> : <CircleDot className="size-3" />}
                        <span className="truncate">{w.branch}</span>
                        {w.status === 'running' && <LoaderCircle className="ml-auto size-3 animate-spin text-sky-300" />}
                        {w.status === 'done' && <Check className="ml-auto size-3 text-emerald-400" />}
                      </p>
                    </motion.button>
                  ))}
                </AnimatePresence>
                {items.length === 0 && <p className="px-1 py-3 text-center text-[11.5px] text-[#4b4f58]">Nothing here</p>}
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-center text-[11.5px] text-[#6b6f78]">Tip: ask the chat to “run 3 agents in parallel” and watch this board fill up.</p>
    </ViewShell>
  )
}

export function AutomationsView({ toast }: { toast: (t: string) => void }) {
  const [list, setList] = useState([
    { name: 'Nightly dependency bump', when: 'Every day · 02:00', agent: 'codex' as AgentId, on: true, runs: 41 },
    { name: 'Triage new GitHub issues', when: 'Every hour', agent: 'claude' as AgentId, on: true, runs: 312 },
    { name: 'Weekly changelog draft', when: 'Fri · 17:00', agent: 'gemini' as AgentId, on: false, runs: 9 },
  ])
  const [running, setRunning] = useState<string | null>(null)
  return (
    <ViewShell
      title="Automations"
      sub="Agents that run on a schedule, in their own worktree, and report back."
      action={
        <button
          type="button"
          onClick={() => {
            setList((l) => [...l, { name: `New automation ${l.length - 2}`, when: 'Every Monday · 09:00', agent: 'claude', on: true, runs: 0 }])
            toast('Automation created')
          }}
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-medium text-black transition hover:bg-white/90"
        >
          <Plus className="size-3.5" /> New automation
        </button>
      }
    >
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {list.map((a, i) => (
            <motion.div key={a.name} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 transition-opacity ${a.on ? '' : 'opacity-60'}`}>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                <CalendarClock className="size-4 text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-white">{a.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#8b8f98]">
                  <AgentMark agent={a.agent} className="size-3" /> {a.when} · {a.runs} runs
                </p>
              </div>
              <button
                type="button"
                disabled={running !== null || !a.on}
                onClick={() => {
                  setRunning(a.name)
                  setTimeout(() => {
                    setRunning(null)
                    setList((l) => l.map((x, j) => (j === i ? { ...x, runs: x.runs + 1 } : x)))
                    toast(`“${a.name}” finished · PR ready`)
                  }, 1800)
                }}
                className="hidden h-7 cursor-pointer items-center gap-1 rounded-md border border-white/10 px-2.5 text-[11.5px] text-[#c9ccd3] transition hover:bg-white/[0.06] hover:text-white disabled:cursor-default disabled:opacity-40 sm:flex"
              >
                {running === a.name ? <LoaderCircle className="size-3 animate-spin" /> : <Play className="size-3" />}
                {running === a.name ? 'Running' : 'Run now'}
              </button>
              <Toggle on={a.on} label={a.name} onChange={(v) => setList((l) => l.map((x, j) => (j === i ? { ...x, on: v } : x)))} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ViewShell>
  )
}

export function MobileView() {
  return (
    <ViewShell title="Vshu Mobile" sub="Watch agents, read terminals and approve actions from your phone.">
      <MobilePair />
      <div className="grid grid-cols-1 gap-2 text-[12px] text-[#9a9ea8] sm:grid-cols-3">
        {['End-to-end encrypted', 'LAN · Tailscale · Relay', 'Push alerts for approvals'].map((t) => (
          <div key={t} className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <Check className="size-3.5 text-emerald-400" /> {t}
          </div>
        ))}
      </div>
    </ViewShell>
  )
}
