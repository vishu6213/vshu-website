import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Bot,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  CircleUser,
  Download,
  LoaderCircle,
  Mic,
  MousePointerClick,
  Network,
  Plug,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
  Workflow,
  X,
  SlidersHorizontal,
  Blocks,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AGENTS, AGENT_ORDER, type AgentId, EASE } from './data'
import { AgentMark, Segmented, Toggle } from './parts'

/* ------------------------------------------------------------------ model */

export type SettingsPage =
  | 'onboarding'
  | 'agents'
  | 'mcp'
  | 'providers'
  | 'orchestration'
  | 'computer'
  | 'voice'
  | 'account'
  | 'general'
  | 'cleanup'
  | 'integrations'
  | 'mobile'
  | 'bots'
  | 'automations'

type NavItem = { id: SettingsPage; label: string; icon: LucideIcon; badge?: string }

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: 'AI capabilities',
    items: [
      { id: 'agents', label: 'Agents', icon: Bot },
      { id: 'mcp', label: 'MCP servers', icon: Plug },
      { id: 'providers', label: 'AI Provider Accounts', icon: UserRound, badge: 'Optional' },
      { id: 'orchestration', label: 'Orchestration', icon: Network },
      { id: 'computer', label: 'Computer Use', icon: MousePointerClick },
      { id: 'voice', label: 'Voice', icon: Mic },
    ],
  },
  {
    section: 'Set up',
    items: [
      { id: 'account', label: 'Vshu Account', icon: CircleUser },
      { id: 'general', label: 'General', icon: SlidersHorizontal },
      { id: 'cleanup', label: 'Workspace Cleanup', icon: Trash2 },
      { id: 'integrations', label: 'Integrations', icon: Blocks },
      { id: 'mobile', label: 'Mobile', icon: Smartphone },
      { id: 'bots', label: 'Bots', icon: Bot },
    ],
  },
  { section: 'Workflows', items: [{ id: 'automations', label: 'Automations', icon: CalendarClock }] },
]

const ALL_NAV = NAV.flatMap((s) => s.items)

type Row =
  | { kind: 'toggle'; key: string; title: string; desc?: string }
  | { kind: 'select'; key: string; title: string; desc?: string; options: string[] }
  | { kind: 'segment'; key: string; title: string; desc?: string; options: string[] }
  | { kind: 'link'; key: string; title: string; desc?: string; options: string[] }

type Group = { title: string; rows: Row[] }

/** Searchable, data-driven rows. Pages with richer UI add custom blocks on top of these. */
const PAGES: Partial<Record<SettingsPage, Group[]>> = {
  general: [
    {
      title: 'Tabs',
      rows: [
        { kind: 'select', key: 'tabOrder', title: 'Tab order', options: ['Most recent', 'Opened order', 'Alphabetical'] },
        { kind: 'toggle', key: 'previewTabs', title: 'Preview tabs', desc: 'Single-clicking a file reuses one preview tab until you edit or pin it.' },
      ],
    },
    {
      title: 'Workspaces',
      rows: [
        { kind: 'link', key: 'wsFolder', title: 'Workspace folder', desc: 'C:\\Users\\you\\vshu\\workspaces', options: ['Folder per project', 'Single folder', 'Next to repo'] },
        { kind: 'link', key: 'otherWt', title: 'Worktrees from other tools', desc: 'Claude Code, GSD and other locations', options: ['All hidden', 'Show all', 'Claude Code only'] },
        { kind: 'link', key: 'openIn', title: 'Open in', desc: "Apps in a workspace's Open in menu", options: ['VS Code', 'Cursor', 'Zed', 'File Explorer'] },
        { kind: 'segment', key: 'runtime', title: 'Default project runtime', desc: 'Projects inherit Windows unless a project overrides it.', options: ['Windows', 'WSL'] },
      ],
    },
    {
      title: 'Confirmations',
      rows: [
        { kind: 'toggle', key: 'cPinned', title: 'Closing a pinned tab' },
        { kind: 'toggle', key: 'cRunning', title: 'Closing a running chat or terminal', desc: "Ask before stopping an agent or command that's still running." },
        { kind: 'toggle', key: 'cWorkspace', title: 'Deleting a workspace' },
        { kind: 'toggle', key: 'cAutomation', title: 'Deleting an automation', desc: 'Its run history is deleted too.' },
        { kind: 'toggle', key: 'cMerge', title: 'Merging a worktree into main' },
      ],
    },
  ],
  orchestration: [
    {
      title: 'Workers',
      rows: [
        { kind: 'toggle', key: 'oParallel', title: 'Let agents spawn worker agents', desc: 'A lead agent can split work into parallel worktrees.' },
        { kind: 'select', key: 'oMax', title: 'Max parallel workers', options: ['3', '5', '8', 'Unlimited'] },
        { kind: 'select', key: 'oReview', title: 'Who reviews worker output', options: ['Lead agent', 'Me', 'Codex'] },
        { kind: 'toggle', key: 'oGate', title: 'Pause at decision gates', desc: 'Workers stop and ask before irreversible steps.' },
      ],
    },
  ],
  computer: [
    {
      title: 'Computer Use',
      rows: [
        { kind: 'toggle', key: 'cuOn', title: 'Allow agents to control app windows', desc: 'Runs in the background without taking your mouse.' },
        { kind: 'segment', key: 'cuMode', title: 'Approval', options: ['Ask', 'Auto'] },
        { kind: 'toggle', key: 'cuShots', title: 'Save screenshots to the chat' },
      ],
    },
    {
      title: 'Chrome',
      rows: [
        { kind: 'toggle', key: 'crCursor', title: 'Show the live agent cursor', desc: 'A labelled cursor follows every click the agent makes.' },
        { kind: 'select', key: 'crProfile', title: 'Chrome profile', options: ['Default', 'Work', 'Testing'] },
      ],
    },
  ],
  voice: [
    {
      title: 'Dictation',
      rows: [
        { kind: 'select', key: 'vMic', title: 'Microphone', options: ['Default microphone', 'Headset (USB)', 'Laptop array'] },
        { kind: 'segment', key: 'vMode', title: 'Activation', options: ['Click', 'Hold', 'Hotword'] },
        { kind: 'toggle', key: 'vAutoSend', title: 'Send after a pause', desc: 'Sends the prompt when you stop talking for 2 seconds.' },
        { kind: 'select', key: 'vLang', title: 'Language', options: ['English', 'Hinglish', 'Hindi', 'Spanish'] },
      ],
    },
  ],
  cleanup: [
    {
      title: 'Automatic cleanup',
      rows: [
        { kind: 'toggle', key: 'clMerged', title: 'Remove merged worktrees', desc: 'Deletes the folder once its branch is merged.' },
        { kind: 'select', key: 'clIdle', title: 'Archive idle workspaces after', options: ['7 days', '14 days', '30 days', 'Never'] },
        { kind: 'toggle', key: 'clNode', title: 'Delete node_modules in archived workspaces' },
      ],
    },
  ],
  mobile: [
    {
      title: 'Connection',
      rows: [
        { kind: 'segment', key: 'mConn', title: 'Connect over', options: ['LAN', 'Tailscale', 'Relay'] },
        { kind: 'toggle', key: 'mPush', title: 'Push alerts', desc: 'Notify my phone when an agent needs approval.' },
        { kind: 'toggle', key: 'mApprove', title: 'Allow approvals from phone' },
      ],
    },
  ],
}

const DEFAULTS: Record<string, string | boolean> = {
  tabOrder: 'Most recent',
  previewTabs: true,
  wsFolder: 'Folder per project',
  otherWt: 'All hidden',
  openIn: 'VS Code',
  runtime: 'Windows',
  cPinned: true,
  cRunning: true,
  cWorkspace: true,
  cAutomation: true,
  cMerge: false,
  oParallel: true,
  oMax: '5',
  oReview: 'Lead agent',
  oGate: true,
  cuOn: true,
  cuMode: 'Ask',
  cuShots: false,
  crCursor: true,
  crProfile: 'Default',
  vMic: 'Default microphone',
  vMode: 'Click',
  vAutoSend: false,
  vLang: 'English',
  clMerged: true,
  clIdle: '14 days',
  clNode: true,
  mConn: 'Tailscale',
  mPush: true,
  mApprove: true,
}

/* --------------------------------------------------------------- shell */

export function SettingsView({
  page,
  setPage,
  onClose,
  toast,
  installed,
  onInstall,
  installing,
  usage,
  bots,
  onNewBot,
}: {
  page: SettingsPage
  setPage: (p: SettingsPage) => void
  onClose: () => void
  toast: (t: string) => void
  installed: Record<AgentId, boolean>
  installing: AgentId | null
  onInstall: (a: AgentId) => void
  usage: { id: AgentId; label: string; pct: number }[]
  bots: { name: string; channel: string; template: string }[]
  onNewBot: () => void
}) {
  const [values, setValues] = useState(DEFAULTS)
  const [q, setQ] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const set = (k: string, v: string | boolean) => {
    setValues((s) => ({ ...s, [k]: v }))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    const el = searchRef.current?.closest('[data-settings]')
    el?.addEventListener('keydown', onKey as EventListener)
    return () => el?.removeEventListener('keydown', onKey as EventListener)
  }, [])

  // search across every data-driven row + page labels
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return null
    const hits: { page: SettingsPage; group: string; row: Row }[] = []
    for (const [p, groups] of Object.entries(PAGES) as [SettingsPage, Group[]][])
      for (const g of groups) for (const r of g.rows) if ((r.title + ' ' + (r.desc ?? '')).toLowerCase().includes(s)) hits.push({ page: p, group: g.title, row: r })
    return { hits, pages: ALL_NAV.filter((n) => n.label.toLowerCase().includes(s)) }
  }, [q])

  const current = ALL_NAV.find((n) => n.id === page)

  return (
    <motion.div
      data-settings
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.28, ease: EASE }}
      className="absolute inset-0 flex gap-2 p-2"
    >
      {/* nav */}
      <aside className="hidden w-[230px] shrink-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0b0d] md:flex">
        <button type="button" onClick={onClose} className="flex h-11 shrink-0 cursor-pointer items-center gap-2 border-b border-white/[0.06] px-4 text-[12.5px] font-medium text-[#c9ccd3] transition hover:text-white">
          <ArrowLeft className="size-3.5" /> Back to app
        </button>
        <div className="p-2.5">
          <label className="flex h-8 items-center gap-2 rounded-lg border border-white/[0.12] bg-black/50 px-2.5 text-[#8b8f98] transition focus-within:border-white/30">
            <Search className="size-3.5 shrink-0" />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" className="w-full min-w-0 bg-transparent text-[12px] text-white outline-none placeholder:text-[#8b8f98]" />
            {q ? (
              <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer">
                <X className="size-3" />
              </button>
            ) : (
              <kbd className="shrink-0 font-mono text-[9.5px] text-[#6b6f78]">Ctrl+F</kbd>
            )}
          </label>
        </div>
        <NavButton active={page === 'onboarding' && !q} onClick={() => (setQ(''), setPage('onboarding'))} icon={CircleDashed} label="Onboarding checklist" />
        <div className="mt-1 min-h-0 flex-1 overflow-y-auto border-t border-white/[0.06] px-2 pt-2 pb-3 [scrollbar-width:thin]">
          {NAV.map((s) => (
            <div key={s.section} className="mb-2">
              <p className="px-2.5 pt-2 pb-1 font-mono text-[9.5px] tracking-[0.16em] text-[#6b6f78] uppercase">{s.section}</p>
              {s.items.map((it) => (
                <NavButton key={it.id} active={page === it.id && !q} onClick={() => (setQ(''), setPage(it.id))} icon={it.icon} label={it.label} badge={it.badge} />
              ))}
            </div>
          ))}
        </div>
      </aside>

      {/* body */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#08090a]">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-white/[0.06] px-4 text-[13px]">
          <button type="button" onClick={onClose} className="grid size-6 cursor-pointer place-items-center rounded-md text-[#8b8f98] hover:bg-white/[0.06] hover:text-white md:hidden" aria-label="Back to app">
            <ArrowLeft className="size-3.5" />
          </button>
          <span className="text-[#8b8f98]">Settings</span>
          <span className="text-[#4b4f58]">/</span>
          <AnimatePresence mode="wait">
            <motion.span key={q ? 'search' : page} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-white">
              {q ? `Search “${q}”` : page === 'onboarding' ? 'Onboarding checklist' : current?.label}
            </motion.span>
          </AnimatePresence>
          {/* mobile page picker */}
          <select
            value={page}
            onChange={(e) => setPage(e.target.value as SettingsPage)}
            className="ml-auto h-7 rounded-md border border-white/10 bg-black px-2 text-[12px] text-white md:hidden"
            aria-label="Settings page"
          >
            <option value="onboarding">Onboarding</option>
            {ALL_NAV.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={onClose} aria-label="Close settings" className="ml-auto hidden size-7 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition hover:bg-white/[0.06] hover:text-white md:grid">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(255,255,255,0.15)_transparent] [scrollbar-width:thin]">
          <AnimatePresence mode="wait">
            <motion.div
              key={q ? 'search' : page}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="mx-auto w-full max-w-[620px] px-4 py-6 sm:px-6"
            >
              {results ? (
                <SearchResults results={results} values={values} set={set} go={(p) => (setQ(''), setPage(p))} />
              ) : (
                <>
                  {page === 'onboarding' && <Onboarding toast={toast} go={setPage} />}
                  {page === 'agents' && <AgentsPage installed={installed} installing={installing} onInstall={onInstall} />}
                  {page === 'mcp' && <McpPage toast={toast} />}
                  {page === 'providers' && <ProvidersPage usage={usage} toast={toast} />}
                  {page === 'account' && <AccountPage toast={toast} />}
                  {page === 'cleanup' && <CleanupBlock />}
                  {page === 'integrations' && <IntegrationsPage />}
                  {page === 'mobile' && <MobilePair />}
                  {page === 'bots' && <BotsPage bots={bots} onNewBot={onNewBot} />}
                  {page === 'automations' && <AutomationsSettings />}
                  {page === 'voice' && <MicTest />}
                  {(PAGES[page] ?? []).map((g) => (
                    <GroupBlock key={g.title} group={g} values={values} set={set} />
                  ))}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    </motion.div>
  )
}

function NavButton({ active, onClick, icon: Icon, label, badge }: { active: boolean; onClick: () => void; icon: LucideIcon; label: string; badge?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative mx-2 flex h-8 w-[calc(100%-1rem)] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[12.5px] transition-colors ${
        active ? 'text-white' : 'text-[#9a9ea8] hover:bg-white/[0.04] hover:text-white'
      }`}
    >
      {active && (
        <motion.span layoutId="settings-nav" transition={{ type: 'spring', stiffness: 450, damping: 36 }} className="absolute inset-0 rounded-lg border border-white/[0.12] bg-white/[0.06]">
          <span className="absolute top-1/2 left-1 h-3 w-0.5 -translate-y-1/2 rounded bg-white/70" />
        </motion.span>
      )}
      <Icon className="relative size-3.5 shrink-0" />
      <span className="relative truncate">{label}</span>
      {badge && <span className="relative ml-auto shrink-0 font-mono text-[8.5px] tracking-[0.1em] text-[#6b6f78] uppercase">{badge}</span>}
    </button>
  )
}

/* --------------------------------------------------------------- rows */

function GroupTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mt-7 mb-2.5 flex items-center gap-2 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#c9ccd3] uppercase first:mt-0">
      <span className="h-2.5 w-0.5 rounded bg-white/50" />
      {children}
    </h3>
  )
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`divide-y divide-white/[0.06] overflow-visible rounded-xl border border-white/[0.08] bg-white/[0.02] ${className}`}>{children}</div>
}

function GroupBlock({ group, values, set }: { group: Group; values: Record<string, string | boolean>; set: (k: string, v: string | boolean) => void }) {
  return (
    <div className="[&:not(:first-child)]:mt-7">
      <GroupTitle>{group.title}</GroupTitle>
      <Card>
        {group.rows.map((r) => (
          <RowView key={r.key} row={r} value={values[r.key]} set={(v) => set(r.key, v)} />
        ))}
      </Card>
    </div>
  )
}

function RowView({ row, value, set }: { row: Row; value: string | boolean; set: (v: string | boolean) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative flex min-h-[52px] items-center gap-4 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-white">{row.title}</p>
        {row.desc && <p className="mt-0.5 truncate text-[11.5px] text-[#8b8f98]">{row.desc}</p>}
      </div>
      {row.kind === 'toggle' && <Toggle on={!!value} onChange={set} label={row.title} />}
      {row.kind === 'segment' && <Segmented id={row.key} value={String(value)} options={row.options} onChange={set} />}
      {(row.kind === 'select' || row.kind === 'link') && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className={
              row.kind === 'select'
                ? 'flex h-8 min-w-40 cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/[0.1] bg-black/40 px-3 text-[12.5px] text-white transition hover:border-white/25'
                : 'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-[#c9ccd3] transition hover:bg-white/[0.05] hover:text-white'
            }
          >
            <AnimatePresence mode="wait">
              <motion.span key={String(value)} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
                {String(value)}
              </motion.span>
            </AnimatePresence>
            {row.kind === 'select' ? <ChevronDown className={`size-3.5 text-[#8b8f98] transition-transform ${open ? 'rotate-180' : ''}`} /> : <ChevronRight className="size-3.5 text-[#8b8f98]" />}
          </button>
          <AnimatePresence>
            {open && (
              <>
                <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                  className="absolute top-full right-0 z-40 mt-1 min-w-44 overflow-hidden rounded-xl border border-white/[0.1] bg-[#16171b] p-1 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)]"
                >
                  {row.options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => {
                        set(o)
                        setOpen(false)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] text-[#c9ccd3] transition hover:bg-white/[0.07] hover:text-white"
                    >
                      {o}
                      {o === value && <Check className="ml-auto size-3.5 text-white" />}
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

function SearchResults({
  results,
  values,
  set,
  go,
}: {
  results: { hits: { page: SettingsPage; group: string; row: Row }[]; pages: NavItem[] }
  values: Record<string, string | boolean>
  set: (k: string, v: string | boolean) => void
  go: (p: SettingsPage) => void
}) {
  if (!results.hits.length && !results.pages.length) return <p className="py-16 text-center text-[13px] text-[#6b6f78]">No settings match. Try “tab”, “worktree” or “voice”.</p>
  return (
    <>
      {results.pages.length > 0 && (
        <>
          <GroupTitle>Pages</GroupTitle>
          <div className="flex flex-wrap gap-2">
            {results.pages.map((p) => (
              <button key={p.id} type="button" onClick={() => go(p.id)} className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-white transition hover:bg-white/[0.07]">
                <p.icon className="size-3.5" /> {p.label}
              </button>
            ))}
          </div>
        </>
      )}
      {results.hits.length > 0 && (
        <div className="mt-7">
          <GroupTitle>Settings</GroupTitle>
          <Card>
            {results.hits.map((h) => (
              <div key={h.row.key}>
                <button type="button" onClick={() => go(h.page)} className="block cursor-pointer px-4 pt-2 font-mono text-[10px] text-[#6b6f78] hover:text-white">
                  {ALL_NAV.find((n) => n.id === h.page)?.label} › {h.group}
                </button>
                <RowView row={h.row} value={values[h.row.key]} set={(v) => set(h.row.key, v)} />
              </div>
            ))}
          </Card>
        </div>
      )}
    </>
  )
}

/* -------------------------------------------------------- custom pages */

const CHECKLIST = [
  { label: 'Install an agent CLI', page: 'agents' },
  { label: 'Open your first project', page: 'general' },
  { label: 'Connect the Chrome extension', page: 'computer' },
  { label: 'Pair the mobile app', page: 'mobile' },
  { label: 'Create a bot teammate', page: 'bots' },
] as const

function Onboarding({ toast, go }: { toast: (t: string) => void; go: (p: SettingsPage) => void }) {
  const [done, setDone] = useState<boolean[]>([true, true, false, false, false])
  const n = done.filter(Boolean).length
  const pct = n / done.length
  return (
    <>
      <div className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
        <svg viewBox="0 0 36 36" className="size-12 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <motion.circle cx="18" cy="18" r="15" fill="none" stroke="#dbe5f4" strokeWidth="3" strokeLinecap="round" strokeDasharray={94.2} animate={{ strokeDashoffset: 94.2 * (1 - pct) }} transition={{ duration: 0.6, ease: EASE }} />
        </svg>
        <div>
          <p className="text-[14px] font-semibold text-white">
            {n} of {done.length} done
          </p>
          <p className="text-[12px] text-[#8b8f98]">{n === done.length ? 'You are all set — happy shipping!' : 'A few quick steps to get the most out of Vshu.'}</p>
        </div>
      </div>
      <GroupTitle>Checklist</GroupTitle>
      <Card>
        {CHECKLIST.map((c, i) => (
          <div key={c.label} className="flex items-center gap-3 px-4 py-3">
            <button
              type="button"
              aria-label={`Mark ${c.label}`}
              onClick={() => {
                setDone((d) => d.map((v, j) => (j === i ? !v : v)))
                if (!done[i] && n + 1 === done.length) toast('Onboarding complete 🎉')
              }}
              className={`grid size-5 cursor-pointer place-items-center rounded-full border transition-colors ${done[i] ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-white/20 hover:border-white/50'}`}
            >
              <AnimatePresence>{done[i] && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="size-3" strokeWidth={3} /></motion.span>}</AnimatePresence>
            </button>
            <span className={`flex-1 text-[13px] transition-colors ${done[i] ? 'text-[#6b6f78] line-through' : 'text-white'}`}>{c.label}</span>
            <button type="button" onClick={() => go(c.page)} className="cursor-pointer text-[12px] text-[#8b8f98] transition hover:text-white">
              Open ›
            </button>
          </div>
        ))}
      </Card>
    </>
  )
}

function AgentsPage({ installed, installing, onInstall }: { installed: Record<AgentId, boolean>; installing: AgentId | null; onInstall: (a: AgentId) => void }) {
  const [def, setDef] = useState<AgentId>('claude')
  return (
    <>
      <GroupTitle>Default agent</GroupTitle>
      <div className="flex flex-wrap gap-2">
        {(['claude', 'codex', 'opencode', 'gemini'] as AgentId[]).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setDef(a)}
            className={`relative flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors ${def === a ? 'border-white/30 text-white' : 'border-white/[0.08] text-[#9a9ea8] hover:text-white'}`}
          >
            {def === a && <motion.span layoutId="def-agent" className="absolute inset-0 rounded-lg bg-white/[0.08]" />}
            <AgentMark agent={a} className="relative size-3.5" />
            <span className="relative">{AGENTS[a].chat}</span>
          </button>
        ))}
      </div>
      <GroupTitle>Installed CLIs</GroupTitle>
      <Card>
        {AGENT_ORDER.map((a) => (
          <div key={a} className="flex items-center gap-3 px-4 py-2.5">
            <AgentMark agent={a} className="size-4" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-white">{AGENTS[a].name}</p>
              <p className="font-mono text-[10.5px] text-[#6b6f78]">{installed[a] ? `${AGENTS[a].models[0]} · on PATH` : 'Not installed'}</p>
            </div>
            {installed[a] ? (
              <span className="flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                <Check className="size-3" /> Ready
              </span>
            ) : (
              <button
                type="button"
                disabled={installing !== null}
                onClick={() => onInstall(a)}
                className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.07] px-2.5 text-[12px] text-white transition hover:bg-white/[0.12] disabled:cursor-wait disabled:opacity-60"
              >
                {installing === a ? <LoaderCircle className="size-3 animate-spin" /> : <Download className="size-3" />}
                {installing === a ? 'Installing…' : 'Install'}
              </button>
            )}
          </div>
        ))}
      </Card>
    </>
  )
}

const MCP = [
  { name: 'vshu-browser', desc: 'Drive the built-in browser & Chrome', on: true },
  { name: 'github', desc: 'Issues, PRs and code search', on: true },
  { name: 'linear', desc: 'Tickets and workflow states', on: false },
  { name: 'postgres', desc: 'Read-only queries on dev DB', on: false },
]

function McpPage({ toast }: { toast: (t: string) => void }) {
  const [list, setList] = useState(MCP)
  return (
    <>
      <div className="flex items-center justify-between">
        <GroupTitle>Servers</GroupTitle>
        <button
          type="button"
          onClick={() => {
            const name = `custom-${list.length - 3}`
            setList((l) => [...l, { name, desc: 'stdio · npx my-mcp-server', on: true }])
            toast(`Added MCP server ${name}`)
          }}
          className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-white/15 px-2.5 text-[12px] text-white transition hover:bg-white/[0.07]"
        >
          <Plus className="size-3" /> Add server
        </button>
      </div>
      <Card>
        <AnimatePresence initial={false}>
          {list.map((s, i) => (
            <motion.div key={s.name} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="flex items-center gap-3 px-4 py-2.5">
              <span className={`size-2 rounded-full transition-colors ${s.on ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 'bg-white/20'}`} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[12.5px] text-white">{s.name}</p>
                <p className="truncate text-[11.5px] text-[#8b8f98]">{s.desc}</p>
              </div>
              <Toggle on={s.on} label={s.name} onChange={(v) => setList((l) => l.map((x, j) => (j === i ? { ...x, on: v } : x)))} />
            </motion.div>
          ))}
        </AnimatePresence>
      </Card>
    </>
  )
}

function ProvidersPage({ usage, toast }: { usage: { id: AgentId; label: string; pct: number }[]; toast: (t: string) => void }) {
  const [linked, setLinked] = useState<Record<string, boolean>>({ claude: true, codex: true, antigravity: true, copilot: false })
  return (
    <>
      <p className="mb-5 text-[12.5px] leading-relaxed text-[#8b8f98]">Vshu uses the accounts your CLIs are already signed in to. Linking them here adds live quota bars to the status bar — zero model markup.</p>
      <GroupTitle>Accounts</GroupTitle>
      <Card>
        {usage.map((u) => (
          <div key={u.id} className="px-4 py-3">
            <div className="flex items-center gap-3">
              <AgentMark agent={u.id} className="size-4" />
              <span className="flex-1 text-[13px] font-medium text-white">{u.label}</span>
              <button
                type="button"
                onClick={() => {
                  setLinked((l) => ({ ...l, [u.id]: !l[u.id] }))
                  toast(linked[u.id] ? `Unlinked ${u.label}` : `Linked ${u.label}`)
                }}
                className={`h-7 cursor-pointer rounded-md px-2.5 text-[12px] transition ${linked[u.id] ? 'text-[#8b8f98] hover:text-rose-300' : 'bg-white font-medium text-black hover:bg-white/90'}`}
              >
                {linked[u.id] ? 'Unlink' : 'Link account'}
              </button>
            </div>
            {linked[u.id] && (
              <div className="mt-2 flex items-center gap-3 pl-7">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${u.pct}%` }} transition={{ duration: 0.8, ease: EASE }} className="h-full rounded-full bg-[#dbe5f4]" />
                </div>
                <span className="w-9 text-right font-mono text-[11px] text-[#c9ccd3]">{u.pct}%</span>
              </div>
            )}
          </div>
        ))}
      </Card>
    </>
  )
}

function AccountPage({ toast }: { toast: (t: string) => void }) {
  const [plan, setPlan] = useState<'Free' | 'Pro'>('Pro')
  return (
    <>
      <div className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-[radial-gradient(120%_120%_at_0%_0%,rgba(169,191,223,0.12),transparent_60%)] p-4">
        <span className="grid size-12 place-items-center rounded-full bg-white text-lg font-bold text-black">V</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-white">you@example.com</p>
          <p className="text-[12px] text-[#8b8f98]">Signed in · 2 devices</p>
        </div>
        <span className="rounded-full border border-white/15 px-2.5 py-0.5 font-mono text-[11px] text-white">{plan}</span>
      </div>
      <GroupTitle>Plan</GroupTitle>
      <Card>
        <div className="flex items-center gap-4 px-4 py-3">
          <div className="flex-1">
            <p className="text-[13px] font-medium text-white">Vshu {plan}</p>
            <p className="text-[11.5px] text-[#8b8f98]">{plan === 'Pro' ? 'Unlimited worktrees, bots & mobile' : '3 parallel worktrees'}</p>
          </div>
          <Segmented id="plan" value={plan} options={['Free', 'Pro'] as const} onChange={(p) => (setPlan(p), toast(`Switched to ${p}`))} />
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-[13px] text-white">Sign out of this device</span>
          <button type="button" onClick={() => toast('This is a demo — you stay signed in 🙂')} className="h-7 cursor-pointer rounded-md border border-white/10 px-2.5 text-[12px] text-rose-300 transition hover:bg-rose-500/10">
            Sign out
          </button>
        </div>
      </Card>
    </>
  )
}

function CleanupBlock() {
  const [phase, setPhase] = useState<'idle' | 'scan' | 'done'>('idle')
  const [p, setP] = useState(0)
  useEffect(() => {
    if (phase !== 'scan') return
    const id = setInterval(() => {
      setP((v) => {
        if (v >= 100) {
          clearInterval(id)
          setPhase('done')
          return 100
        }
        return v + 4
      })
    }, 50)
    return () => clearInterval(id)
  }, [phase])
  return (
    <div className="mb-7 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-white">{phase === 'done' ? 'Freed 1.24 GB' : '6 stale worktrees · 1.24 GB'}</p>
          <p className="text-[11.5px] text-[#8b8f98]">{phase === 'done' ? 'Removed merged branches and cached node_modules.' : 'Merged or idle for more than 14 days.'}</p>
        </div>
        <button
          type="button"
          disabled={phase === 'scan'}
          onClick={() => {
            setP(0)
            setPhase(phase === 'done' ? 'idle' : 'scan')
          }}
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-medium text-black transition hover:bg-white/90 disabled:opacity-70"
        >
          {phase === 'scan' ? <LoaderCircle className="size-3.5 animate-spin" /> : phase === 'done' ? <Check className="size-3.5" /> : <Trash2 className="size-3.5" />}
          {phase === 'scan' ? 'Cleaning…' : phase === 'done' ? 'Done' : 'Clean now'}
        </button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div animate={{ width: `${phase === 'idle' ? 0 : p}%` }} className="h-full rounded-full bg-gradient-to-r from-[#8a95a6] to-white" />
      </div>
    </div>
  )
}

const INTEGRATIONS = [
  { name: 'GitHub', desc: 'PRs, issues, checks', icon: Workflow },
  { name: 'Linear', desc: 'Work from tickets', icon: Sparkles },
  { name: 'Slack', desc: 'Talk to your bots', icon: Bot },
  { name: 'Telegram', desc: 'Bots on the go', icon: Smartphone },
]

function IntegrationsPage() {
  const [state, setState] = useState<Record<string, 'off' | 'busy' | 'on'>>({ GitHub: 'on' })
  return (
    <>
      <GroupTitle>Connected apps</GroupTitle>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {INTEGRATIONS.map((it) => {
          const s = state[it.name] ?? 'off'
          return (
            <motion.div key={it.name} whileHover={{ y: -2 }} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.05]">
                  <it.icon className="size-4 text-white" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-white">{it.name}</p>
                  <p className="text-[11.5px] text-[#8b8f98]">{it.desc}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={s === 'busy'}
                onClick={() => {
                  if (s === 'on') return setState((x) => ({ ...x, [it.name]: 'off' }))
                  setState((x) => ({ ...x, [it.name]: 'busy' }))
                  setTimeout(() => setState((x) => ({ ...x, [it.name]: 'on' })), 1100)
                }}
                className={`mt-3 flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md text-[12px] transition ${
                  s === 'on' ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border border-white/15 bg-white/[0.05] text-white hover:bg-white/[0.1]'
                }`}
              >
                {s === 'busy' ? <LoaderCircle className="size-3 animate-spin" /> : s === 'on' ? <Check className="size-3" /> : null}
                {s === 'busy' ? 'Connecting…' : s === 'on' ? 'Connected' : 'Connect'}
              </button>
            </motion.div>
          )
        })}
      </div>
    </>
  )
}

export function QrCode({ seed = 7, className = 'size-32' }: { seed?: number; className?: string }) {
  const cells = useMemo(() => {
    const out: boolean[] = []
    let x = seed * 9301 + 49297
    for (let i = 0; i < 21 * 21; i++) {
      x = (x * 9301 + 49297) % 233280
      out.push(x / 233280 > 0.52)
    }
    return out
  }, [seed])
  const finder = (r: number, c: number) => {
    const inBox = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7
    const box = inBox(0, 0) ? [0, 0] : inBox(0, 14) ? [0, 14] : inBox(14, 0) ? [14, 0] : null
    if (!box) return null
    const rr = r - box[0]
    const cc = c - box[1]
    return rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4)
  }
  return (
    <div className={`relative grid grid-cols-[repeat(21,1fr)] rounded-lg bg-white p-2 ${className}`}>
      {cells.map((v, i) => {
        const f = finder(Math.floor(i / 21), i % 21)
        return <span key={i} className={(f ?? v) ? 'bg-black' : ''} />
      })}
      <span className="pointer-events-none absolute inset-x-2 h-0.5 animate-[qr-scan_2.2s_ease-in-out_infinite] bg-sky-400/80 shadow-[0_0_12px_rgba(56,189,248,0.9)]" />
    </div>
  )
}

export function MobilePair() {
  const [paired, setPaired] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <div className="mb-7 flex flex-col items-center gap-5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:flex-row">
      <AnimatePresence mode="wait">
        {paired ? (
          <motion.div key="ok" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid size-32 place-items-center rounded-lg border border-emerald-400/30 bg-emerald-400/10">
            <Check className="size-10 text-emerald-300" />
          </motion.div>
        ) : (
          <motion.div key="qr" exit={{ scale: 0.8, opacity: 0 }}>
            <QrCode />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-[14px] font-semibold text-white">{paired ? 'Pixel 9 paired' : 'Scan with Vshu Mobile'}</p>
        <p className="mt-1 text-[12px] leading-relaxed text-[#8b8f98]">
          {paired ? 'Live terminals, approvals and push alerts are on. End-to-end encrypted.' : 'Open the Android app and point it at this code. Works over LAN, Tailscale or the encrypted relay.'}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (paired) return setPaired(false)
            setBusy(true)
            setTimeout(() => {
              setBusy(false)
              setPaired(true)
            }, 1400)
          }}
          className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-medium text-black transition hover:bg-white/90"
        >
          {busy && <LoaderCircle className="size-3.5 animate-spin" />}
          {busy ? 'Waiting for phone…' : paired ? 'Unpair' : 'Simulate scan'}
        </button>
      </div>
    </div>
  )
}

function BotsPage({ bots, onNewBot }: { bots: { name: string; channel: string; template: string }[]; onNewBot: () => void }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <GroupTitle>Your bots</GroupTitle>
        <button type="button" onClick={onNewBot} className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-white px-2.5 text-[12px] font-medium text-black transition hover:bg-white/90">
          <Plus className="size-3" /> New bot
        </button>
      </div>
      {bots.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.12] p-8 text-center text-[12.5px] text-[#8b8f98]">No bots yet. A bot is an AI teammate you can message from Slack or Telegram — it runs agents for you.</div>
      ) : (
        <Card>
          {bots.map((b) => (
            <div key={b.name} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-sky-300 to-violet-400 text-[12px] font-bold text-black">{b.name[0]}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-white">{b.name}</p>
                <p className="text-[11.5px] text-[#8b8f98]">
                  {b.template} · {b.channel}
                </p>
              </div>
              <span className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald-400" /> online
              </span>
            </div>
          ))}
        </Card>
      )}
    </>
  )
}

function AutomationsSettings() {
  const [list, setList] = useState([
    { name: 'Nightly dependency bump', when: 'Every day · 02:00', on: true },
    { name: 'Triage new GitHub issues', when: 'Every hour', on: true },
    { name: 'Weekly changelog draft', when: 'Fri · 17:00', on: false },
  ])
  return (
    <>
      <GroupTitle>Scheduled</GroupTitle>
      <Card>
        {list.map((a, i) => (
          <div key={a.name} className="flex items-center gap-3 px-4 py-3">
            <CalendarClock className="size-4 shrink-0 text-[#8b8f98]" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-white">{a.name}</p>
              <p className="font-mono text-[10.5px] text-[#6b6f78]">{a.when}</p>
            </div>
            <Toggle on={a.on} label={a.name} onChange={(v) => setList((l) => l.map((x, j) => (j === i ? { ...x, on: v } : x)))} />
          </div>
        ))}
      </Card>
    </>
  )
}

function MicTest() {
  const [on, setOn] = useState(false)
  return (
    <div className="mb-7 flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
      <button
        type="button"
        onClick={() => setOn((v) => !v)}
        className={`relative grid size-10 cursor-pointer place-items-center rounded-full transition ${on ? 'bg-rose-400 text-black' : 'bg-white/[0.08] text-white hover:bg-white/[0.14]'}`}
        aria-label="Test microphone"
      >
        {on && <span className="absolute inset-0 animate-ping rounded-full bg-rose-400/40" />}
        <Mic className="relative size-4" />
      </button>
      <div className="flex h-8 flex-1 items-center gap-[3px]">
        {Array.from({ length: 36 }).map((_, i) => (
          <span
            key={i}
            className="w-full rounded-full bg-white/40"
            style={{
              height: on ? undefined : 3,
              animation: on ? `mic-bar ${0.5 + ((i * 37) % 9) / 12}s ease-in-out ${(i % 7) * 0.06}s infinite alternate` : undefined,
            }}
          />
        ))}
      </div>
      <span className="w-16 text-right text-[12px] text-[#8b8f98]">{on ? 'Listening' : 'Test mic'}</span>
    </div>
  )
}
