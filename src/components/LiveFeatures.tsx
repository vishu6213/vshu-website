import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  CalendarClock,
  Check,
  Download,
  GitBranch,
  Globe,
  Layers,
  List,
  Loader2,
  MousePointer,
  QrCode,
  RefreshCw,
  Settings,
  Smartphone,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Reveal, SectionHead } from './ui'

const DOCK_TABS = [
  { id: 'workspaces', label: 'Workspaces', detail: '3 active Git worktrees', icon: Layers },
  { id: 'tasks', label: 'Tasks', detail: 'Linear & GitHub sync', icon: List },
  { id: 'automations', label: 'Automations', detail: 'Scheduled cron runs', icon: CalendarClock },
  { id: 'mobile', label: 'Vshu Mobile', detail: 'Android APK paired', icon: Smartphone },
  { id: 'settings', label: 'Settings', detail: 'Instant preferences & accounts', icon: Settings },
] as const

const CHROME_STEPS = [
  { cmd: 'vshu chrome status --json', note: 'Extension connected' },
  { cmd: 'vshu chrome navigate https://app.local/deploy', note: 'Opened in live Chrome' },
  { cmd: 'vshu chrome click @btn_deploy', note: 'Clicked with live cursor' },
  { cmd: 'vshu chrome type @release_tag "prod-rc1" --submit', note: 'Submitted in 140ms' },
] as const

const USAGE_ROWS = [
  { name: 'Antigravity', pct: 63, color: 'bg-sky-400', reset: '2h 57m' },
  { name: 'Claude · Team', pct: 27, color: 'bg-amber-400', reset: '2d 17h' },
  { name: 'Codex · Plus', pct: 24, color: 'bg-emerald-400', reset: '3d 23h' },
  { name: 'Cursor · Free', pct: 8, color: 'bg-violet-400', reset: '4d 22h' },
] as const

const WORKTREE_CARDS = [
  { branch: 'master', agent: 'Claude', status: '12/12 tests passed', files: '+42 / -11', dot: 'bg-emerald-400' },
  { branch: 'feat/ws-auth', agent: 'Codex', status: 'PR #42 ready to review', files: '+118 / -24', dot: 'bg-sky-400' },
  { branch: 'fix/chrome-ext', agent: 'OpenCode', status: 'Driving live Chrome tab', files: '+36 / -8', dot: 'bg-amber-400' },
] as const

export function LiveFeatures() {
  const [dockIndex, setDockIndex] = useState(0)
  const [installPhase, setInstallPhase] = useState<'idle' | 'installing' | 'ready'>('idle')
  const [chromeStep, setChromeStep] = useState(0)
  const [quotaPulse, setQuotaPulse] = useState(0)
  const [worktreeIdx, setWorktreeIdx] = useState(0)
  const [mobileAlert, setMobileAlert] = useState(false)

  useEffect(() => {
    const dockTimer = setInterval(() => setDockIndex((i) => (i + 1) % DOCK_TABS.length), 2400)
    const installTimer = setInterval(
      () => setInstallPhase((p) => (p === 'idle' ? 'installing' : p === 'installing' ? 'ready' : 'idle')),
      2200
    )
    const chromeTimer = setInterval(() => setChromeStep((s) => (s + 1) % CHROME_STEPS.length), 2000)
    const wtTimer = setInterval(() => setWorktreeIdx((w) => (w + 1) % WORKTREE_CARDS.length), 2600)
    const mobileTimer = setInterval(() => setMobileAlert((m) => !m), 2800)
    return () => {
      clearInterval(dockTimer)
      clearInterval(installTimer)
      clearInterval(chromeTimer)
      clearInterval(wtTimer)
      clearInterval(mobileTimer)
    }
  }, [])

  const activeDock = DOCK_TABS[dockIndex]
  const activeWorktree = WORKTREE_CARDS[worktreeIdx]

  return (
    <section id="features" className="relative py-16 sm:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="00"
          label="Live ADE Features"
          title={
            <>
              Interactive by design, <span className="text-dim">built for parallel speed.</span>
            </>
          }
          lede="Click any card below to test Vshu's live Agentic Development Environment — from the bottom-center App Rail Dock and 1-click CLI setup to Chrome automation and mobile pairing."
        />

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: Bottom-Center App Rail Dock */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                Bottom-Center App Rail Dock
              </span>
              <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim">
                Clickable
              </span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Instant view switching without clutter
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              Switch between Workspaces, Tasks, Automations, Mobile, and Settings from a floating pill dock centered in the bottom bar.
            </p>

            <div className="mt-6 rounded-xl border border-line bg-black/70 p-3 sm:p-4">
              <div className="mb-4 flex items-center justify-between">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeDock.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"
                  >
                    <activeDock.icon className="size-4 shrink-0 text-accent-hi" />
                    <span className="text-sm font-medium text-white">{activeDock.label}</span>
                    <span className="truncate font-mono text-xs text-faint">· {activeDock.detail}</span>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex items-center justify-center rounded-full border border-line bg-white/[0.025] px-3 py-1.5 sm:justify-between">
                <span className="hidden font-mono text-[10.5px] text-faint sm:inline">Used 24%</span>
                <div className="flex items-center gap-1 rounded-full border border-line bg-white/[0.04] px-2 py-1">
                  {DOCK_TABS.map((tab, idx) => {
                    const Icon = tab.icon
                    const active = idx === dockIndex
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDockIndex(idx)}
                        aria-label={tab.label}
                        className={`relative grid size-6 cursor-pointer place-items-center rounded-md transition-colors ${
                          active ? 'text-white' : 'text-dim hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="live-dock-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            className="absolute inset-0 rounded-md border border-white/20 bg-white/12 shadow-[0_0_14px_-4px_rgba(205,218,238,0.45)]"
                          />
                        )}
                        <Icon className="relative z-10 size-3.5" />
                      </button>
                    )
                  })}
                </div>
                <span className="hidden font-mono text-[10.5px] text-faint sm:inline">3 Active</span>
              </div>
            </div>
          </Reveal>

          {/* Card 2: 1-Click Agent CLI Installer */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                1-Click Agent CLI Installer
              </span>
              <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim">
                Try clicking Install
              </span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Install missing CLIs straight from Settings
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              Missing <code className="font-mono text-fg">agy</code>, Claude Code, or Codex? Click Install once and Vshu runs the official setup and verifies it automatically.
            </p>

            <div className="mt-6 space-y-2.5 rounded-xl border border-line bg-black/70 p-3 sm:p-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.025] px-3 py-2.5 sm:px-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">agy CLI (Antigravity)</p>
                  <p className="truncate font-mono text-[11px] text-dim">
                    {installPhase === 'idle'
                      ? 'Not installed on this host'
                      : installPhase === 'installing'
                        ? 'Running official installer…'
                        : 'Installed & verified on PATH'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInstallPhase((p) => (p === 'idle' ? 'installing' : p === 'installing' ? 'ready' : 'idle'))
                  }
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    installPhase === 'ready'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                  }`}
                >
                  {installPhase === 'installing' ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : installPhase === 'ready' ? (
                    <Check className="size-3" />
                  ) : (
                    <Download className="size-3" />
                  )}
                  {installPhase === 'idle' ? 'Install' : installPhase === 'installing' ? 'Installing…' : 'Ready'}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/60 bg-white/[0.015] px-3 py-2 text-xs sm:px-3.5">
                <span className="text-dim">Claude Code · Codex · OpenCode</span>
                <span className="font-mono text-emerald-400">Detected ✓</span>
              </div>
            </div>
          </Reveal>

          {/* Card 3: Live Chrome Extension + Turn-1 Automation */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                Live Chrome Automation
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                Connected
              </span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Turn-1 browser control in your real Chrome
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              OpenCode, Claude, Codex, and Antigravity see <code className="font-mono text-fg">vshu chrome</code> from the first prompt — driving logged-in tabs with a visible live cursor.
            </p>

            <div className="mt-6 relative overflow-hidden rounded-xl border border-line bg-black/70 p-3 sm:p-4">
              <div className="flex items-center gap-2 border-b border-line pb-2.5 font-mono text-[11px] text-dim">
                <Globe className="size-3.5 shrink-0 text-sky-400" />
                <span className="truncate">Chrome Bridge · 127.0.0.1</span>
                <motion.span
                  animate={{ x: [0, 12, 4, 0], y: [0, -3, 2, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300"
                >
                  <MousePointer className="size-2.5" /> Live Cursor
                </motion.span>
              </div>
              <div className="mt-3 space-y-1.5 font-mono text-[11.5px]">
                {CHROME_STEPS.map((step, idx) => {
                  const active = idx === chromeStep
                  return (
                    <button
                      key={step.cmd}
                      type="button"
                      onClick={() => setChromeStep(idx)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1 text-left transition-colors ${
                        active ? 'bg-white/[0.08] text-white' : 'text-faint hover:text-dim'
                      }`}
                    >
                      <span className="truncate">$ {step.cmd}</span>
                      {active && <span className="ml-2 hidden shrink-0 text-[10px] text-emerald-400 sm:inline">{step.note}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </Reveal>

          {/* Card 4: Live Multi-Agent Quotas */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                Live Multi-Agent Quotas
              </span>
              <button
                type="button"
                onClick={() => setQuotaPulse((n) => n + 1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim transition-colors hover:border-white/25 hover:text-white"
              >
                <RefreshCw className="size-2.5" />
                Refresh
              </button>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Track every AI quota at a glance
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              Unified rate-limit bars and reset countdowns across Antigravity, Claude, Codex, and Cursor right in your bottom status dock.
            </p>

            <div className="mt-6 space-y-2.5 rounded-xl border border-line bg-black/70 p-3 sm:p-4">
              {USAGE_ROWS.map((row, idx) => (
                <div key={`${row.name}-${quotaPulse}`} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{row.name}</span>
                    <span className="font-mono text-[11px] text-dim">
                      {row.reset} · <span className="text-white">{row.pct}%</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${row.pct}%` }}
                      transition={{ duration: 0.75, delay: idx * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
                      className={`h-full rounded-full ${row.color}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          {/* Card 5: Parallel Git Worktree Switcher */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                Parallel Git Worktrees
              </span>
              <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim">
                Zero Conflicts
              </span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Click between live branches in 0ms
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              Every agent works inside its own Git worktree with independent terminals, file diffs, and build state.
            </p>

            <div className="mt-6 rounded-xl border border-line bg-black/70 p-3 sm:p-4">
              <div className="flex flex-wrap gap-2">
                {WORKTREE_CARDS.map((wt, idx) => {
                  const selected = idx === worktreeIdx
                  return (
                    <button
                      key={wt.branch}
                      type="button"
                      onClick={() => setWorktreeIdx(idx)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-all ${
                        selected
                          ? 'border-white/30 bg-white/10 text-white'
                          : 'border-line bg-white/[0.02] text-dim hover:text-white'
                      }`}
                    >
                      <GitBranch className="size-3" />
                      {wt.branch}
                    </button>
                  )
                })}
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeWorktree.branch}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-white/[0.02] px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`size-2 shrink-0 rounded-full ${activeWorktree.dot}`} />
                    <span className="font-medium text-white">{activeWorktree.agent}</span>
                    <span className="truncate text-dim">· {activeWorktree.status}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-emerald-400">{activeWorktree.files}</span>
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>

          {/* Card 6: Vshu Mobile Companion & Alerts */}
          <Reveal className="group relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.01))] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.12em] text-accent-hi uppercase">
                Vshu Mobile &amp; Push Alerts
              </span>
              <button
                type="button"
                onClick={() => setMobileAlert((m) => !m)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10.5px] text-dim transition-colors hover:border-white/25 hover:text-white"
              >
                <Bell className="size-2.5" />
                Toggle Alert
              </button>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Pair Android in one QR scan
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              Monitor active agents over LAN or Tailscale, read live terminal output, and approve actions straight from your phone.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-black/70 p-3 sm:flex-nowrap sm:gap-4 sm:p-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-white">
                  <QrCode className="size-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">Android APK Ready</p>
                  <p className="truncate font-mono text-[11px] text-dim">Encrypted E2EE · LAN / Relay</p>
                </div>
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={mobileAlert ? 'alert' : 'synced'}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.2 }}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 font-mono text-[11px] ${
                    mobileAlert
                      ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  }`}
                >
                  {mobileAlert ? 'Agent needs approval!' : 'Phone synced ✓'}
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
