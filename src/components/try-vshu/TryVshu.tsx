import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AudioLines,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Coffee,
  Command as CommandIcon,
  Crosshair,
  Download,
  Ellipsis,
  File as FileIcon,
  FileCode,
  Files,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Keyboard,
  Layers,
  LayoutGrid,
  LayoutPanelLeft,
  List,
  ListFilter,
  LoaderCircle,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Minus,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  SquareTerminal,
  Terminal as TerminalIcon,
  X,
  Bell,
  Paperclip,
  Image as ImageIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AGENTS, BASE_TREE, EASE, FILES, SUGGESTIONS, pickScript, type AgentId, type DiffLine, type TreeNode } from './data'
import { BotWizard, NewTabMenu, UsagePopover, type NewTabAction, type Usage } from './overlays'
import { AgentMark, CodeView, DiffView, IconBtn, MenuItem, Popover, StepView, type LiveStep, type StepState } from './parts'
import { SettingsView, type SettingsPage } from './settings'
import { AutomationsView, BrowserPane, MobileView, TasksView } from './views'
import { useLoop, useReduced } from '../../lib/motion'

/* ------------------------------------------------------------------ types */

type Tab =
  | { id: string; kind: 'chat'; agent: AgentId; model: string }
  | { id: string; kind: 'terminal'; title: string }
  | { id: string; kind: 'file'; path: string }
  | { id: string; kind: 'diff'; path: string }
  | { id: string; kind: 'browser'; url: string }

type Msg =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'agent'; agent: AgentId; wt: string; steps: LiveStep[]; status: 'running' | 'done' | 'stopped' }

type Change = { status: 'M' | 'A'; diff: DiffLine[]; content: string }
type WtStatus = 'idle' | 'running' | 'done'
type Worktree = { branch: string; agent?: AgentId; status: WtStatus; task?: string; age: string }
type TermLine = { kind: 'in' | 'out' | 'err' | 'ok'; text: string; wt?: string }
type Toast = { id: number; text: string }
type View = 'workspace' | 'tasks' | 'automations' | 'mobile' | 'settings'
type Menu = null | 'model' | 'access' | 'plus' | 'run' | 'more' | 'account' | 'usage' | 'downloads' | 'keys'

let uid = 0
const nid = () => `${Date.now().toString(36)}-${(uid++).toString(36)}`
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
class Stopped extends Error {}

const REPO_URL = 'https://github.com/acme/acme-web'

const PROJECTS = [
  { id: 'vw', name: 'vshu website', badge: 'VW', color: '#fb923c' },
  { id: 'aw', name: 'acme-web', badge: 'AW', color: '#4ade80' },
  { id: 'ba', name: 'browser automation', badge: 'BA', color: '#facc15' },
] as const

const SCRIPTS = [
  { id: 'github', label: 'github', desc: 'Open the repo in a browser tab' },
  { id: 'test', label: 'test', desc: 'pnpm test' },
  { id: 'dev', label: 'dev', desc: 'pnpm dev' },
  { id: 'lint', label: 'lint', desc: 'pnpm lint' },
] as const

const INITIAL_USAGE: Usage[] = [
  { id: 'claude', label: 'Claude · Team', pct: 50, reset: 2 * 3600 + 41 * 60 },
  { id: 'codex', label: 'Codex · Plus', pct: 26, reset: 3 * 86400 + 5 * 3600 },
  { id: 'antigravity', label: 'Antigravity', pct: 59, reset: 4 * 3600 + 12 * 60 },
  { id: 'copilot', label: 'Copilot · Free', pct: 0, reset: 12 * 86400 },
]

const INITIAL_INSTALLED = Object.fromEntries((Object.keys(AGENTS) as AgentId[]).map((a) => [a, !AGENTS[a].install])) as Record<AgentId, boolean>

/* ---------------------------------------------------------- main component */

export function TryVshu() {
  /* ---------- window & layout */
  const [win, setWin] = useState<'normal' | 'min' | 'closed'>('normal')
  const [tall, setTall] = useState(false)
  const [showSidebar, setShowSidebar] = useState(true)
  const [showFiles, setShowFiles] = useState(false)
  const [view, setView] = useState<View>('workspace')
  const [settingsPage, setSettingsPage] = useState<SettingsPage>('general')
  const [menu, setMenu] = useState<Menu>(null)
  const [newTabOpen, setNewTabOpen] = useState(false)

  /* ---------- tabs */
  const [tabs, setTabs] = useState<Tab[]>([
    { id: 'browser-1', kind: 'browser', url: REPO_URL },
    { id: 'chat-1', kind: 'chat', agent: 'claude', model: 'Fable 5.1' },
  ])
  const [activeTab, setActiveTab] = useState('chat-1')

  /* ---------- conversations */
  const [threads, setThreads] = useState<Record<string, Msg[]>>({ 'chat-1': [] })
  const [busyTab, setBusyTab] = useState<string | null>(null)
  const stopRef = useRef(false)
  const approvalRef = useRef<((ok: boolean) => void) | null>(null)

  /* ---------- composer */
  const [draft, setDraft] = useState('')
  const [access, setAccess] = useState<'full' | 'ask'>('full')
  const [dictating, setDictating] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  /* ---------- repo */
  const [changes, setChanges] = useState<Record<string, Change>>({})
  const [fixed, setFixed] = useState(false)
  const [worktrees, setWorktrees] = useState<Worktree[]>([{ branch: 'main', status: 'idle', age: '19m' }])
  const [activeWt, setActiveWt] = useState('main')
  const [openProjects, setOpenProjects] = useState<Record<string, boolean>>({ aw: true })

  /* ---------- files panel */
  const [panel, setPanel] = useState<'files' | 'changes'>('files')
  const [fileMode, setFileMode] = useState<'names' | 'contents'>('names')
  const [fileQuery, setFileQuery] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({ src: true, 'src/cart': true })

  /* ---------- terminal */
  const [term, setTerm] = useState<Record<string, TermLine[]>>({})
  const [termInput, setTermInput] = useState('')
  const [termHist, setTermHist] = useState<string[]>([])
  const [termIdx, setTermIdx] = useState(-1)
  const [script, setScript] = useState<(typeof SCRIPTS)[number]['id']>('github')

  /* ---------- agents, bots, usage, chrome */
  const [installed, setInstalled] = useState(INITIAL_INSTALLED)
  const [installing, setInstalling] = useState<AgentId | null>(null)
  const [bots, setBots] = useState<{ name: string; channel: string; template: string }[]>([])
  const [botCard, setBotCard] = useState(true)
  const [botsOpen, setBotsOpen] = useState(true)
  const [projectsOpen, setProjectsOpen] = useState(true)
  const [wizard, setWizard] = useState(false)
  const [chrome, setChrome] = useState<'off' | 'connecting' | 'on'>('off')
  const [usage, setUsage] = useState(INITIAL_USAGE)
  const [elapsed, setElapsed] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [awake, setAwake] = useState(false)
  const [voiceLevel, setVoiceLevel] = useState(false)
  const [updates, setUpdates] = useState(6)

  /* ---------- palette, toasts */
  const [palette, setPalette] = useState(false)
  const [paletteQ, setPaletteQ] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])

  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const termScrollRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const interacted = useRef(false)
  const [touched, setTouched] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [entered, setEntered] = useState(false)
  const reduced = useReduced()
  /* ghost cursor used by the autoplay demo */
  const [ghost, setGhost] = useState({ x: 0, y: 0, on: false, tap: 0 })
  const demoIter = useRef(0)
  const demoTabs = useRef<string[]>([])
  const demoOn = !reduced && !touched

  const tab = tabs.find((t) => t.id === activeTab) ?? tabs[0]
  const chatTab = tab.kind === 'chat' ? tab : null
  const chatAgent: AgentId = chatTab?.agent ?? 'claude'
  const msgs = chatTab ? (threads[chatTab.id] ?? []) : []
  const busy = busyTab !== null
  const changeCount = Object.keys(changes).length
  const adds = Object.values(changes).reduce((s, c) => s + c.diff.filter((l) => l.t === '+').length, 0)
  const dels = Object.values(changes).reduce((s, c) => s + c.diff.filter((l) => l.t === '-').length, 0)
  const runningCount = worktrees.filter((w) => w.status === 'running').length

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  /* ---------- visibility: tick countdowns only while on screen */
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        setOnScreen(e.isIntersecting)
        if (e.isIntersecting) setEntered(true)
      },
      { threshold: 0.1 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!onScreen) return
    const id = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(id)
  }, [onScreen])
  /* usage meters tick a little while on screen, like the real status bar polling providers */
  useEffect(() => {
    if (!onScreen) return
    const id = setInterval(() => {
      setUsage((u) => {
        const i = Math.floor(Math.random() * u.length)
        const base = INITIAL_USAGE.find((x) => x.id === u[i].id)?.pct ?? u[i].pct
        return u.map((x, j) => (j === i ? { ...x, pct: Math.max(base - 3, Math.min(base + 9, x.pct + (Math.random() < 0.65 ? 1 : -1))) } : x))
      })
    }, 4200)
    return () => clearInterval(id)
  }, [onScreen])

  /* ------------------------------------------------------------ tab ops */

  const openTab = useCallback((t: Tab) => {
    setView('workspace')
    setTabs((cur) => {
      const same = cur.find(
        (x) =>
          x.kind === t.kind &&
          ((x.kind === 'file' && t.kind === 'file' && x.path === t.path) || (x.kind === 'diff' && t.kind === 'diff' && x.path === t.path)),
      )
      if (same) {
        setActiveTab(same.id)
        return cur
      }
      setActiveTab(t.id)
      return [...cur, t]
    })
  }, [])

  const newChat = useCallback(
    (agent: AgentId = 'claude', model?: string) => {
      const id = `chat-${nid()}`
      setThreads((th) => ({ ...th, [id]: [] }))
      openTab({ id, kind: 'chat', agent, model: model ?? AGENTS[agent].models[0] })
      setTimeout(() => inputRef.current?.focus(), 80)
    },
    [openTab],
  )

  const newTerminal = useCallback(
    (shell = 'PowerShell 7.5') => {
      const n = tabs.filter((t) => t.kind === 'terminal').length + 1
      const id = `term-${nid()}`
      setTerm((tm) => ({
        ...tm,
        [id]: [
          { kind: 'out', text: `Vshu terminal · ${shell} · worktree ${activeWt}` },
          { kind: 'out', text: "Type 'help' to see what you can try." },
        ],
      }))
      openTab({ id, kind: 'terminal', title: n === 1 ? 'Terminal' : `Terminal ${n}` })
      return id
    },
    [tabs, activeWt, openTab],
  )

  const closeTab = (id: string) => {
    if (id === busyTab) return toast('That agent is still working — stop it first')
    setTabs((cur) => {
      if (cur.length <= 1) {
        toast('Keep at least one tab open')
        return cur
      }
      const idx = cur.findIndex((t) => t.id === id)
      const next = cur.filter((t) => t.id !== id)
      if (id === activeTab) setActiveTab(next[Math.max(0, idx - 1)].id)
      return next
    })
  }

  const stepTab = (dir: 1 | -1) => {
    const i = tabs.findIndex((t) => t.id === activeTab)
    const n = tabs[(i + dir + tabs.length) % tabs.length]
    setView('workspace')
    setActiveTab(n.id)
  }

  const patchTab = (fn: (t: Extract<Tab, { kind: 'chat' }>) => Extract<Tab, { kind: 'chat' }>) => {
    if (!chatTab) return
    setTabs((cur) => cur.map((t) => (t.id === chatTab.id && t.kind === 'chat' ? fn(t) : t)))
  }

  const addWorktree = useCallback(
    (branch?: string) => {
      const name = branch ?? `feat/task-${worktrees.length}`
      if (worktrees.some((w) => w.branch === name)) return toast(`${name} already exists`)
      setWorktrees((w) => [...w, { branch: name, status: 'idle', age: 'now' }])
      setActiveWt(name)
      toast(`Created worktree ${name}`)
    },
    [worktrees, toast],
  )

  const install = useCallback(
    (a: AgentId) => {
      if (installing || installed[a]) return
      setInstalling(a)
      toast(`Installing ${AGENTS[a].name}…`)
      setTimeout(() => {
        setInstalled((s) => ({ ...s, [a]: true }))
        setInstalling(null)
        toast(`${AGENTS[a].name} installed ✓`)
      }, 2200)
    },
    [installing, installed, toast],
  )

  const openSettings = (p: SettingsPage = 'general') => {
    setSettingsPage(p)
    setView('settings')
    setMenu(null)
    setNewTabOpen(false)
  }

  /* -------------------------------------------------------- agent runner */

  const patchAgentMsg = useCallback((tabId: string, msgId: string, fn: (m: Extract<Msg, { role: 'agent' }>) => Extract<Msg, { role: 'agent' }>) => {
    setThreads((th) => ({ ...th, [tabId]: (th[tabId] ?? []).map((m) => (m.id === msgId && m.role === 'agent' ? fn(m) : m)) }))
  }, [])

  const applyChange = useCallback((file: string, change: Change) => {
    setChanges((c) => ({ ...c, [file]: change }))
    if (file === 'src/cart/vat.ts') setFixed(true)
    setShowFiles(true)
    setPanel('changes')
  }, [])

  const send = useCallback(
    async (raw?: string) => {
      const text = (raw ?? draft).trim()
      if (!text || busy || !chatTab) return
      interacted.current = true
      setDraft('')
      setMenu(null)

      if (text === '/clear') return setThreads((th) => ({ ...th, [chatTab.id]: [] }))
      if (text === '/help') return toast('Try: fix the failing test · add dark mode · run agents in parallel')
      if (text.startsWith('/worktree')) return addWorktree(text.split(/\s+/)[1])
      if (text.startsWith('/settings')) {
        setSettingsPage('general')
        setView('settings')
        return
      }

      const tabId = chatTab.id
      const agent = chatTab.agent
      const agentId = nid()
      setThreads((th) => ({
        ...th,
        [tabId]: [...(th[tabId] ?? []), { id: nid(), role: 'user', text }, { id: agentId, role: 'agent', agent, wt: activeWt, steps: [], status: 'running' }],
      }))
      setBusyTab(tabId)
      stickRef.current = true
      stopRef.current = false
      const wt = activeWt
      setWorktrees((ws) => ws.map((w) => (w.branch === wt ? { ...w, status: 'running', agent, task: text.slice(0, 32) } : w)))
      setUsage((u) => u.map((x) => (x.id === agent ? { ...x, pct: Math.min(99, x.pct + 1 + Math.round(Math.random() * 2)) } : x)))

      const steps = pickScript(text, agent, fixed)
      const guard = async (ms: number) => {
        const end = performance.now() + ms
        while (performance.now() < end) {
          if (stopRef.current) throw new Stopped()
          await sleep(Math.min(60, end - performance.now()))
        }
        if (stopRef.current) throw new Stopped()
      }

      try {
        await guard(450)
        for (const step of steps) {
          patchAgentMsg(tabId, agentId, (m) => ({ ...m, steps: [...m.steps, { ...step, state: 'running', shown: 0 }] }))
          const setState = (state: StepState, extra?: Partial<LiveStep>) =>
            patchAgentMsg(tabId, agentId, (m) => ({ ...m, steps: m.steps.map((s, i) => (i === m.steps.length - 1 ? ({ ...s, state, ...extra } as LiveStep) : s)) }))
          const commit = () => {
            if (step.kind === 'tool' && step.file && step.diff && step.change)
              applyChange(step.file, { status: step.change, diff: step.diff, content: step.content ?? FILES[step.file] ?? '' })
          }

          if (step.kind === 'text') {
            let shown = 0
            while (shown < step.text.length) {
              await guard(18)
              shown = Math.min(step.text.length, shown + 2 + Math.floor(Math.random() * 4))
              const s = shown
              setState('running', { shown: s })
            }
            setState('done', { shown: step.text.length })
          } else if (step.kind === 'tool' && (step.tool === 'Edit' || step.tool === 'Write') && access === 'ask') {
            await guard(400)
            setState('awaiting')
            const ok = await new Promise<boolean>((resolve) => {
              approvalRef.current = resolve
            })
            approvalRef.current = null
            if (stopRef.current) throw new Stopped()
            if (!ok) {
              setState('rejected')
              continue
            }
            setState('running')
            await guard(step.ms * 0.6)
            commit()
            setState('done')
          } else if (step.kind === 'worktrees') {
            for (const w of step.names) {
              await guard(450)
              setWorktrees((ws) =>
                ws.some((x) => x.branch === w.branch)
                  ? ws.map((x) => (x.branch === w.branch ? { ...x, status: 'running', agent: w.agent, task: w.task } : x))
                  : [...ws, { branch: w.branch, agent: w.agent, status: 'running', task: w.task, age: 'now' }],
              )
            }
            setState('done')
            step.names.forEach((w, i) => {
              setTimeout(() => setWorktrees((ws) => ws.map((x) => (x.branch === w.branch ? { ...x, status: 'done' } : x))), 3200 + i * 1700)
            })
          } else {
            await guard(step.ms)
            commit()
            setState('done')
          }
          await guard(220)
        }
        patchAgentMsg(tabId, agentId, (m) => ({ ...m, status: 'done' }))
        setWorktrees((ws) => ws.map((w) => (w.branch === wt ? { ...w, status: 'done' } : w)))
      } catch (e) {
        if (!(e instanceof Stopped)) console.error(e)
        patchAgentMsg(tabId, agentId, (m) => ({
          ...m,
          status: 'stopped',
          steps: m.steps.map((s) => (s.state === 'running' || s.state === 'awaiting' ? { ...s, state: 'rejected' } : s)),
        }))
        setWorktrees((ws) => ws.map((w) => (w.branch === wt ? { ...w, status: 'idle' } : w)))
      } finally {
        setBusyTab(null)
      }
    },
    [draft, busy, chatTab, toast, addWorktree, activeWt, fixed, access, patchAgentMsg, applyChange],
  )

  const stop = () => {
    stopRef.current = true
    approvalRef.current?.(false)
  }

  /* ---------------------------------------------------- auto-scroll */

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [threads, activeTab])

  useEffect(() => {
    const el = termScrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [term, activeTab])

  const dictate = async () => {
    if (dictating || busy) return
    interacted.current = true
    setDictating(true)
    const sample = SUGGESTIONS[1]
    setDraft('')
    await sleep(500)
    for (let i = 1; i <= sample.length; i++) {
      setDraft(sample.slice(0, i))
      await sleep(35)
    }
    setDictating(false)
    inputRef.current?.focus()
  }

  /* ------------------------------------------------------------ terminal */

  const runCommand = (tabId: string, raw: string) => {
    const cmd = raw.trim()
    const out: TermLine[] = [{ kind: 'in', text: cmd, wt: activeWt }]
    const [c, ...args] = cmd.split(/\s+/)
    const lc = (c ?? '').toLowerCase()
    const push = () => setTerm((t) => ({ ...t, [tabId]: [...(t[tabId] ?? []), ...out] }))
    if (!cmd) return push()
    if (lc === 'clear' || lc === 'cls') return setTerm((t) => ({ ...t, [tabId]: [] }))
    if (lc === 'help') {
      out.push(
        { kind: 'out', text: 'Try these:' },
        { kind: 'out', text: '  ls                 list files' },
        { kind: 'out', text: '  git status         see what the agents changed' },
        { kind: 'out', text: '  git branch         list worktree branches' },
        { kind: 'out', text: '  pnpm test          run the test suite' },
        { kind: 'out', text: '  pnpm dev           start the dev server' },
        { kind: 'out', text: '  vshu new <name>    create a worktree' },
        { kind: 'out', text: '  claude | codex     open an agent chat' },
        { kind: 'out', text: '  clear              clear the screen' },
      )
    } else if (lc === 'ls' || lc === 'dir') {
      out.push({ kind: 'out', text: '.github  .vshu  src  tests  package.json  README.md  tsconfig.json  vite.config.ts' })
    } else if (lc === 'git' && args[0] === 'status') {
      out.push({ kind: 'out', text: `On branch ${activeWt}` })
      if (!changeCount) out.push({ kind: 'out', text: 'nothing to commit, working tree clean' })
      else {
        out.push({ kind: 'out', text: 'Changes not staged for commit:' })
        Object.entries(changes).forEach(([p, ch]) => out.push({ kind: ch.status === 'A' ? 'ok' : 'err', text: `  ${ch.status === 'A' ? 'new file: ' : 'modified: '}  ${p}` }))
      }
    } else if (lc === 'git' && args[0] === 'branch') {
      worktrees.forEach((w) => out.push({ kind: w.branch === activeWt ? 'ok' : 'out', text: `${w.branch === activeWt ? '* ' : '  '}${w.branch}` }))
    } else if (lc === 'git') {
      out.push({ kind: 'out', text: 'Try `git status` or `git branch` in this demo.' })
    } else if ((lc === 'pnpm' || lc === 'npm') && args[0]?.startsWith('test')) {
      if (fixed) out.push({ kind: 'ok', text: ' ✓ tests/vat.test.ts (2)' }, { kind: 'ok', text: ' ✓ tests/cart.test.ts (1)' }, { kind: 'ok', text: ' Tests  3 passed (3)' })
      else
        out.push(
          { kind: 'err', text: ' ✗ withVat > adds 20% UK VAT — expected 3000 to be 1200' },
          { kind: 'err', text: ' ✗ withVat > adds 19% DE VAT — expected 2900 to be 1190' },
          { kind: 'ok', text: ' ✓ tests/cart.test.ts (1)' },
          { kind: 'out', text: ' Tests  2 failed | 1 passed (3)   → ask an agent to fix it' },
        )
    } else if ((lc === 'pnpm' || lc === 'npm') && (args[0] === 'dev' || args[0] === 'run')) {
      out.push({ kind: 'out', text: '  VITE v7.1.0  ready in 312 ms' }, { kind: 'ok', text: '  ➜  Local:   http://localhost:5173/' }, { kind: 'out', text: '  ➜  press h + enter to show help' })
    } else if ((lc === 'pnpm' || lc === 'npm') && args[0] === 'lint') {
      out.push({ kind: 'ok', text: ' ✓ 0 problems · 24 files checked in 41ms' })
    } else if (lc === 'vshu' && (args[0] === 'new' || (args[0] === 'worktree' && args[1] === 'new'))) {
      const name = args[0] === 'new' ? args[1] : args[2]
      if (!name) out.push({ kind: 'err', text: 'usage: vshu new <branch>' })
      else {
        addWorktree(name)
        out.push({ kind: 'ok', text: `✓ worktree ${name} created at ~/.vshu/wt/${name.replace(/\//g, '-')}` })
      }
    } else if (lc === 'vshu') {
      out.push({ kind: 'out', text: 'vshu new <branch> · vshu worktree list · vshu chrome status' })
      if (args[0] === 'worktree') worktrees.forEach((w) => out.push({ kind: 'out', text: `  ${w.branch}${w.agent ? `  (${AGENTS[w.agent].name})` : ''}` }))
      if (args[0] === 'chrome') out.push({ kind: chrome === 'on' ? 'ok' : 'err', text: chrome === 'on' ? '✓ Chrome extension connected' : '✗ Chrome extension not connected — click it in the sidebar' })
    } else if (lc in AGENTS) {
      const a = lc as AgentId
      if (!installed[a]) out.push({ kind: 'err', text: `${AGENTS[a].name} is not installed — use + → ${AGENTS[a].name} to install it` })
      else {
        out.push({ kind: 'ok', text: `Opening ${AGENTS[a].name} in chat view…` })
        setTimeout(() => newChat(a), 400)
      }
    } else if (lc === 'echo') {
      out.push({ kind: 'out', text: args.join(' ') })
    } else if (lc === 'pwd') {
      out.push({ kind: 'out', text: `C:\\Users\\you\\acme-web${activeWt === 'main' ? '' : `\\.vshu\\wt\\${activeWt}`}` })
    } else {
      out.push({ kind: 'err', text: `${c}: The term '${c}' is not recognized. Type 'help' for what works in this demo.` })
    }
    push()
  }

  const runScript = (id: (typeof SCRIPTS)[number]['id']) => {
    setScript(id)
    setMenu(null)
    if (id === 'github') {
      const b = tabs.find((t) => t.kind === 'browser')
      if (b) {
        setView('workspace')
        setActiveTab(b.id)
      } else openTab({ id: `browser-${nid()}`, kind: 'browser', url: REPO_URL })
      return
    }
    const existing = tabs.find((t) => t.kind === 'terminal')
    const tid = existing?.id ?? newTerminal()
    if (existing) {
      setView('workspace')
      setActiveTab(existing.id)
    }
    setTimeout(() => runCommand(tid, `pnpm ${id}`), 120)
  }

  const onTermKey = (e: KeyboardEvent<HTMLInputElement>, tabId: string) => {
    if (e.key === 'Enter') {
      interacted.current = true
      runCommand(tabId, termInput)
      if (termInput.trim()) setTermHist((h) => [...h, termInput])
      setTermInput('')
      setTermIdx(-1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const i = termIdx < 0 ? termHist.length - 1 : Math.max(0, termIdx - 1)
      if (termHist[i] !== undefined) {
        setTermIdx(i)
        setTermInput(termHist[i])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (termIdx < 0) return
      const i = termIdx + 1
      if (i >= termHist.length) {
        setTermIdx(-1)
        setTermInput('')
      } else {
        setTermIdx(i)
        setTermInput(termHist[i])
      }
    }
  }

  const onComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void send()
    } else if (e.key === 'Escape') setMenu(null)
  }

  const slashOpen = draft.startsWith('/') && !draft.includes(' ')

  /* ------------------------------------------------------------ new tab */

  const pickNewTab = (a: NewTabAction) => {
    setNewTabOpen(false)
    if (a.kind === 'agent') return newChat(a.agent, a.model)
    if (a.kind === 'powershell') return void newTerminal('PowerShell 7.5')
    if (a.kind === 'terminal') return void newTerminal('Git Bash')
    if (a.kind === 'git') {
      setShowFiles(true)
      setPanel('changes')
      return
    }
    if (a.kind === 'browser') return openTab({ id: `browser-${nid()}`, kind: 'browser', url: 'about:blank' })
    if (a.kind === 'file') return openTab({ id: 'file-README.md', kind: 'file', path: 'README.md' })
    if (a.kind === 'mobile') return setView('mobile')
    openSettings('agents')
  }

  /* ------------------------------------------------------------ palette */

  const PALETTE = [
    { key: 'chat-claude', label: 'New Claude chat', hint: 'tab' },
    { key: 'chat-codex', label: 'New Codex chat', hint: 'tab' },
    { key: 'chat-opencode', label: 'New OpenCode chat', hint: 'tab' },
    { key: 'terminal', label: 'New terminal', hint: 'tab' },
    { key: 'browser', label: 'Open repo in browser', hint: 'tab' },
    { key: 'worktree', label: 'New worktree', hint: 'git' },
    { key: 'changes', label: 'Review changes', hint: 'panel' },
    { key: 'test', label: 'Run tests', hint: 'script' },
    { key: 'settings', label: 'Open settings', hint: 'Ctrl ,' },
    { key: 'tasks', label: 'Show tasks', hint: 'view' },
    { key: 'automations', label: 'Show automations', hint: 'view' },
    { key: 'bot', label: 'Create a bot', hint: 'bots' },
    { key: 'sidebar', label: 'Toggle sidebar', hint: 'view' },
  ] as const
  const filteredPalette = PALETTE.filter((p) => p.label.toLowerCase().includes(paletteQ.toLowerCase()))
  const runPalette = (key: (typeof PALETTE)[number]['key']) => {
    setPalette(false)
    if (key.startsWith('chat-')) return newChat(key.slice(5) as AgentId)
    if (key === 'terminal') return void newTerminal()
    if (key === 'browser') return runScript('github')
    if (key === 'worktree') return addWorktree()
    if (key === 'changes') return (setView('workspace'), setShowFiles(true), setPanel('changes'))
    if (key === 'test') return runScript('test')
    if (key === 'settings') return openSettings()
    if (key === 'tasks' || key === 'automations') return setView(key)
    if (key === 'bot') return setWizard(true)
    setShowSidebar((v) => !v)
  }

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
        setPaletteQ('')
      } else if (mod && e.key === ',') {
        e.preventDefault()
        setSettingsPage('general')
        setView('settings')
      } else if (mod && e.key.toLowerCase() === 't') {
        e.preventDefault()
        setNewTabOpen(true)
      } else if (e.key === 'Escape') {
        setPalette(false)
        setMenu(null)
        setNewTabOpen(false)
      }
    }
    el.addEventListener('keydown', onKey)
    return () => el.removeEventListener('keydown', onKey)
  }, [])

  /* ------------------------------------------------------------- tree */

  const tree = useMemo(() => {
    if (!changes['src/components/ThemeToggle.tsx']) return BASE_TREE
    const add = (nodes: TreeNode[]): TreeNode[] =>
      nodes.map((n) =>
        n.path === 'src/components' && n.children
          ? { ...n, children: [...n.children, { name: 'ThemeToggle.tsx', path: 'src/components/ThemeToggle.tsx' }].sort((a, b) => a.name.localeCompare(b.name)) }
          : n.children
            ? { ...n, children: add(n.children) }
            : n,
      )
    return add(BASE_TREE)
  }, [changes])

  const matches = (n: TreeNode): boolean => {
    if (!fileQuery) return true
    const q = fileQuery.toLowerCase()
    if (n.children) return n.children.some(matches)
    if (fileMode === 'contents') return (changes[n.path]?.content ?? FILES[n.path] ?? '').toLowerCase().includes(q)
    return n.name.toLowerCase().includes(q)
  }

  const renderTree = (nodes: TreeNode[], depth = 0): ReactNode =>
    nodes.filter(matches).map((n) => {
      const isDir = !!n.children
      const isOpen = open[n.path] || !!fileQuery
      const ch = changes[n.path]
      const dirChanged = isDir && Object.keys(changes).some((p) => p.startsWith(n.path + '/'))
      return (
        <div key={n.path}>
          <button
            type="button"
            onClick={() => (isDir ? setOpen((o) => ({ ...o, [n.path]: !o[n.path] })) : openTab({ id: `file-${n.path}`, kind: 'file', path: n.path }))}
            className="flex h-[26px] w-full cursor-pointer items-center gap-1.5 rounded-md pr-2 text-left text-[12.5px] text-[#c9ccd3] transition-colors hover:bg-white/[0.05]"
            style={{ paddingLeft: 6 + depth * 14 }}
          >
            {isDir ? <ChevronRight className={`size-3 shrink-0 text-[#6b6f78] transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} /> : <span className="w-3 shrink-0" />}
            {isDir ? (
              isOpen ? <FolderOpen className="size-3.5 shrink-0 text-[#8b8f98]" /> : <Folder className="size-3.5 shrink-0 text-[#8b8f98]" />
            ) : /\.(tsx?|css)$/.test(n.name) ? (
              <FileCode className="size-3.5 shrink-0 text-[#8b8f98]" />
            ) : (
              <FileIcon className="size-3.5 shrink-0 text-[#8b8f98]" />
            )}
            <span className={`truncate ${ch ? (ch.status === 'A' ? 'text-emerald-300' : 'text-amber-200') : dirChanged ? 'text-amber-200/80' : ''}`}>{n.name}</span>
            {ch && <span className={`ml-auto font-mono text-[10px] ${ch.status === 'A' ? 'text-emerald-300' : 'text-amber-200'}`}>{ch.status}</span>}
            {!ch && dirChanged && <span className="ml-auto size-1.5 rounded-full bg-amber-200/80" />}
          </button>
          <AnimatePresence initial={false}>
            {isDir && isOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden">
                {renderTree(n.children!, depth + 1)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )
    })

  /* ============================================================== render */

  const tabLabel = (t: Tab) =>
    t.kind === 'chat'
      ? `${AGENTS[t.agent].chat} Chat`
      : t.kind === 'terminal'
        ? t.title
        : t.kind === 'file'
          ? t.path.split('/').pop()!
          : t.kind === 'diff'
            ? `Δ ${t.path.split('/').pop()}`
            : t.url.replace(/^https?:\/\//, '')

  const tabIcon = (t: Tab) =>
    t.kind === 'chat' ? (
      <span className="flex items-center gap-1">
        {busyTab === t.id ? <LoaderCircle className="size-3 animate-spin text-sky-300" /> : <CheckCircle2 className="size-3 text-emerald-400" />}
        <AgentMark agent={t.agent} className="size-3" />
      </span>
    ) : t.kind === 'terminal' ? (
      <SquareTerminal className="size-3 text-sky-400" />
    ) : t.kind === 'browser' ? (
      <Lock className="size-3 text-[#8b8f98]" />
    ) : (
      <FileCode className="size-3 text-[#8b8f98]" />
    )

  const closePopover = () => setMenu(null)

  /* ------------------------------------------------------------ autoplay */
  // Until the visitor touches the mock, a ghost cursor drives the real handlers: type a prompt,
  // send it, open a terminal and run the tests, or fan a task out to parallel worktrees.
  const sendRef = useRef(send)
  const newTerminalRef = useRef(newTerminal)
  const runCommandRef = useRef(runCommand)
  const busyRef = useRef(busy)
  useEffect(() => {
    sendRef.current = send
    newTerminalRef.current = newTerminal
    runCommandRef.current = runCommand
    busyRef.current = busy
  })

  const demoPoint = (key: string) => {
    const root = rootRef.current
    const el = root?.querySelector<HTMLElement>(`[data-demo="${key}"]`)
    if (!root || !el) return null
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const b = root.getBoundingClientRect()
    const k = b.width / (root.offsetWidth || b.width) || 1
    return { x: (r.left - b.left + Math.min(r.width * 0.5, 60)) / k, y: (r.top - b.top + r.height * 0.6) / k }
  }

  useLoop(onScreen, demoOn, async ({ sleep: wait }) => {
    const iter = demoIter.current
    demoIter.current += 1
    const move = async (key: string, ms = 750) => {
      const pt = demoPoint(key)
      if (!pt) return false
      setGhost((g) => ({ ...g, x: pt.x, y: pt.y, on: true }))
      await wait(ms)
      return true
    }
    const tap = async () => {
      setGhost((g) => ({ ...g, tap: g.tap + 1 }))
      await wait(260)
    }
    const waitIdle = async () => {
      await wait(700)
      for (let n = 0; busyRef.current && n < 160; n++) await wait(250)
    }

    // reset to a clean workspace
    const leftover = demoTabs.current
    demoTabs.current = []
    setView('workspace')
    setMenu(null)
    setNewTabOpen(false)
    setPalette(false)
    setTabs((cur) => cur.filter((t) => !leftover.includes(t.id)))
    setActiveTab('chat-1')
    setThreads((th) => ({ ...th, 'chat-1': [] }))
    setDraft('')
    setChanges({})
    setFixed(false)
    setWorktrees([{ branch: 'main', status: 'idle', age: '19m' }])
    setActiveWt('main')
    await wait(1300)

    const root = rootRef.current
    if (root) setGhost((g) => ({ ...g, x: root.offsetWidth * 0.82, y: root.offsetHeight * 0.88, on: true }))
    await wait(500)

    if (iter % 2 === 0) {
      const text = SUGGESTIONS[0]
      if (await move('composer', 850)) await tap()
      for (let i = 1; i <= text.length; i++) {
        setDraft(text.slice(0, i))
        await wait(22 + Math.random() * 34)
      }
      await wait(350)
      await move('send', 650)
      await tap()
      void sendRef.current(text)
      await wait(500)
      await move('thread', 1200)
      await waitIdle()
      await wait(900)
      if (await move('new-tab', 800)) {
        await tap()
        setNewTabOpen(true)
        await wait(900)
        setNewTabOpen(false)
      }
      const id = newTerminalRef.current()
      demoTabs.current.push(id)
      await wait(700)
      await move('term-input', 600)
      const cmd = 'pnpm test'
      for (let i = 1; i <= cmd.length; i++) {
        setTermInput(cmd.slice(0, i))
        await wait(60)
      }
      await wait(300)
      runCommandRef.current(id, cmd)
      setTermInput('')
      await wait(2800)
      if (await move('tab-chat-1', 800)) await tap()
      setActiveTab('chat-1')
      await wait(2600)
    } else {
      if (await move('chip-2', 950)) await tap()
      void sendRef.current(SUGGESTIONS[2])
      await wait(900)
      await move('projects', 1000)
      await waitIdle()
      await wait(3600)
    }
    setGhost((g) => ({ ...g, on: false }))
    await wait(2200)
  })

  const takeOver = () => {
    interacted.current = true
    if (touched) return
    setTouched(true)
    setGhost((g) => ({ ...g, on: false }))
    if (!reduced) toast('You’re driving now · every button works')
  }

  const quickAction = (k: 'chat' | 'term' | 'split' | 'settings') => {
    if (k === 'chat') newChat(chatAgent)
    else if (k === 'term') newTerminal()
    else if (k === 'split') setShowFiles((v) => !v)
    else openSettings()
  }

  return (
    <div
      ref={rootRef}
      onPointerDown={takeOver}
      onKeyDownCapture={takeOver}
      className={`relative flex flex-col gap-1.5 overflow-hidden rounded-[16px] border border-white/[0.09] bg-black p-1.5 text-[13px] text-[#e6e7ea] shadow-[0_50px_120px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.02),inset_0_1px_0_rgba(255,255,255,0.06)] transition-[height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        tall ? 'h-[760px] sm:h-[860px]' : 'h-[660px] sm:h-[720px]'
      }`}
    >
      <div className="relative flex min-h-0 flex-1 gap-1.5">
        {view === 'settings' ? (
          <AnimatePresence>
            <SettingsView
              key="settings"
              page={settingsPage}
              setPage={setSettingsPage}
              onClose={() => setView('workspace')}
              toast={toast}
              installed={installed}
              installing={installing}
              onInstall={install}
              usage={usage}
              bots={bots}
              onNewBot={() => setWizard(true)}
            />
          </AnimatePresence>
        ) : (
          <>
            {/* ============================== SIDEBAR */}
            <AnimatePresence initial={false}>
              {showSidebar && (
                <motion.aside
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 236, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className={`hidden shrink-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0b0d] transition-[translate,filter] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] md:flex ${(entered || reduced) ? '' : '-translate-x-10 blur-[6px]'}`}
                >
                  <div className="flex h-10 w-[236px] shrink-0 items-center gap-0.5 px-2">
                    <img src="/assets/vshu-mark.webp" alt="" className="mr-0.5 size-5 rounded" />
                    <div className="relative">
                      <IconBtn
                        label="Menu"
                        onClick={() => {
                          setPalette(true)
                          setPaletteQ('')
                        }}
                      >
                        <Ellipsis className="size-3.5" />
                      </IconBtn>
                    </div>
                    <IconBtn label="Hide sidebar" onClick={() => setShowSidebar(false)}>
                      <PanelLeft className="size-3.5" />
                    </IconBtn>
                    <IconBtn label="Previous tab" onClick={() => stepTab(-1)} className="ml-auto">
                      <ArrowLeft className="size-3.5" />
                    </IconBtn>
                    <IconBtn label="Next tab" onClick={() => stepTab(1)}>
                      <ArrowRight className="size-3.5" />
                    </IconBtn>
                  </div>

                  <div className="w-[236px] px-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPalette(true)
                        setPaletteQ('')
                      }}
                      className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 text-[12.5px] text-[#8b8f98] transition hover:border-white/20 hover:text-white"
                    >
                      <Search className="size-3.5" /> Search
                      <kbd className="ml-auto font-mono text-[10px] text-[#4b4f58]">Ctrl K</kbd>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (chrome === 'on') return toast('Chrome extension connected · agents can drive your tabs')
                        setChrome('connecting')
                        setTimeout(() => {
                          setChrome('on')
                          toast('Chrome extension connected ✓')
                        }, 1300)
                      }}
                      className="group mt-2 flex w-[92px] cursor-pointer flex-col items-center gap-1 rounded-xl py-2 text-[11.5px] font-semibold text-[#c9ccd3] transition hover:bg-white/[0.04] hover:text-white"
                    >
                      <motion.span animate={chrome === 'connecting' ? { rotate: [0, -12, 12, 0] } : {}} transition={{ repeat: chrome === 'connecting' ? Infinity : 0, duration: 0.6 }}>
                        <MousePointer2 className="size-4" />
                      </motion.span>
                      Chrome extension
                      <span
                        className={`size-1.5 rounded-full transition-colors ${chrome === 'on' ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : chrome === 'connecting' ? 'animate-pulse-dot bg-sky-400' : 'bg-amber-400'}`}
                      />
                    </button>
                  </div>

                  <div className="mt-2 flex min-h-0 w-[236px] flex-1 flex-col overflow-y-auto px-2 [scrollbar-width:none]">
                    {/* BOTS */}
                    <SectionHeader label="Bots" open={botsOpen} onToggle={() => setBotsOpen((v) => !v)}>
                      <IconBtn label="New bot" onClick={() => setWizard(true)}>
                        <Plus className="size-3.5" />
                      </IconBtn>
                    </SectionHeader>
                    <AnimatePresence initial={false}>
                      {botsOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="overflow-hidden">
                          {bots.map((b) => (
                            <motion.button
                              key={b.name}
                              type="button"
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              onClick={() => openSettings('bots')}
                              className="mb-1 flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.04]"
                            >
                              <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-sky-300 to-violet-400 text-[10px] font-bold text-black">{b.name[0]}</span>
                              <span className="flex-1 truncate text-[12.5px] font-medium text-white">{b.name}</span>
                              <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald-400" />
                            </motion.button>
                          ))}
                          <AnimatePresence>
                            {botCard && bots.length === 0 && (
                              <motion.div exit={{ opacity: 0, scale: 0.95, height: 0 }} className="mb-2 rounded-xl border border-white/[0.06] bg-[linear-gradient(160deg,rgba(255,255,255,0.06),rgba(255,255,255,0.015))] p-2.5">
                                <div className="flex items-center gap-2">
                                  <div className="flex -space-x-1.5">
                                    {['#7dd3fc', '#f5c26b', '#f9a8d4'].map((c, i) => (
                                      <motion.span
                                        key={c}
                                        animate={{ y: [0, -2, 0] }}
                                        transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.25 }}
                                        className="grid size-6 place-items-center rounded-full border-2 border-[#121316] text-[11px]"
                                        style={{ background: c }}
                                      >
                                        {['🐧', '🦊', '🐙'][i]}
                                      </motion.span>
                                    ))}
                                  </div>
                                  <span className="text-[12.5px] font-semibold text-white">Run checks on a schedule</span>
                                </div>
                                <div className="mt-2.5 flex items-center gap-1">
                                  <button type="button" onClick={() => setWizard(true)} className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-[#dbe5f4] px-2.5 text-[12px] font-semibold text-black transition hover:bg-white">
                                    <Plus className="size-3" /> New bot
                                  </button>
                                  <button type="button" onClick={() => setBotCard(false)} className="h-7 cursor-pointer rounded-md px-2.5 text-[12px] text-[#9a9ea8] transition hover:text-white">
                                    Skip
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* PROJECTS */}
                    <div data-demo="projects" />
                    <SectionHeader label="Projects" open={projectsOpen} onToggle={() => setProjectsOpen((v) => !v)}>
                      <IconBtn label="Notifications" onClick={() => toast(runningCount ? `${runningCount} agents running` : 'No notifications')}>
                        <Bell className="size-3.5" />
                      </IconBtn>
                      <IconBtn label="Filters" onClick={() => toast('Filter by status, agent or branch')}>
                        <SlidersHorizontal className="size-3.5" />
                      </IconBtn>
                      <IconBtn label="Open folder" onClick={() => toast('Open any folder or repo in the app')}>
                        <FolderPlus className="size-3.5" />
                      </IconBtn>
                      <IconBtn label="New worktree" onClick={() => addWorktree()}>
                        <Plus className="size-3.5" />
                      </IconBtn>
                    </SectionHeader>
                    <AnimatePresence initial={false}>
                      {projectsOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="space-y-0.5 overflow-hidden pb-2">
                          {PROJECTS.map((p) => {
                            const isOpen = !!openProjects[p.id]
                            const wts = p.id === 'aw' ? worktrees : [{ branch: 'main', status: 'idle' as WtStatus, age: '2d' }]
                            return (
                              <div key={p.id}>
                                <button
                                  type="button"
                                  onClick={() => setOpenProjects((o) => ({ ...o, [p.id]: !o[p.id] }))}
                                  className="group flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left transition hover:bg-white/[0.04]"
                                >
                                  <span className="grid h-4 w-5 shrink-0 place-items-center rounded-[4px] bg-white/[0.06] font-mono text-[8.5px] font-bold" style={{ color: p.color }}>
                                    {p.badge}
                                  </span>
                                  <span className="flex-1 truncate text-[13px] font-semibold text-white">{p.name}</span>
                                  {p.id === 'aw' && runningCount > 0 && <LoaderCircle className="size-3 animate-spin text-sky-300" />}
                                  <ChevronRight className={`size-3 text-[#6b6f78] opacity-0 transition group-hover:opacity-100 ${isOpen ? 'rotate-90 opacity-100' : ''}`} />
                                </button>
                                <AnimatePresence initial={false}>
                                  {isOpen && (
                                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="space-y-0.5 overflow-hidden pl-3">
                                      <AnimatePresence initial={false}>
                                        {wts.map((w) => {
                                          const active = p.id === 'aw' && activeWt === w.branch
                                          return (
                                            <motion.button
                                              layout
                                              key={w.branch}
                                              type="button"
                                              initial={{ opacity: 0, x: -10 }}
                                              animate={{ opacity: 1, x: 0 }}
                                              exit={{ opacity: 0, height: 0 }}
                                              onClick={() => {
                                                if (p.id !== 'aw') return toast(`This demo's live repo is acme-web`)
                                                setActiveWt(w.branch)
                                                setView('workspace')
                                                toast(`Switched to worktree ${w.branch}`)
                                              }}
                                              className={`relative flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.035]'}`}
                                            >
                                              <span className="grid size-3 shrink-0 place-items-center">
                                                {w.status === 'running' ? (
                                                  <LoaderCircle className="size-3 animate-spin text-sky-300" />
                                                ) : w.status === 'done' ? (
                                                  <Check className="size-3 text-emerald-400" />
                                                ) : (
                                                  <GitBranch className="size-3 text-[#6b6f78]" />
                                                )}
                                              </span>
                                              <span className="min-w-0 flex-1">
                                                <span className="block truncate font-mono text-[11.5px] text-[#dfe1e6]">{w.branch}</span>
                                                {'agent' in w && w.agent && (
                                                  <span className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-[#8b8f98]">
                                                    <AgentMark agent={w.agent} className="size-2.5" /> {w.task ?? AGENTS[w.agent].name}
                                                  </span>
                                                )}
                                              </span>
                                              <span className="shrink-0 font-mono text-[10px] text-[#4b4f58]">{w.age}</span>
                                            </motion.button>
                                          )
                                        })}
                                      </AnimatePresence>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            )
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="m-2 flex h-10 w-[220px] shrink-0 items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.02] px-2">
                    <div className="flex h-5 flex-1 items-center gap-[2px] overflow-hidden px-1">
                      {Array.from({ length: 22 }).map((_, i) => (
                        <span
                          key={i}
                          className="w-[3px] rounded-full bg-white/30"
                          style={{ height: voiceLevel ? undefined : 2, animation: voiceLevel ? `mic-bar ${0.45 + ((i * 29) % 7) / 10}s ease-in-out ${(i % 5) * 0.07}s infinite alternate` : undefined }}
                        />
                      ))}
                    </div>
                    <IconBtn label="Pick an element" onClick={() => toast('Element picker: click anything in the browser tab to send it to the agent')}>
                      <Crosshair className="size-3.5" />
                    </IconBtn>
                    <IconBtn label="Voice" active={voiceLevel} onClick={() => setVoiceLevel((v) => !v)}>
                      <AudioLines className="size-3.5" />
                    </IconBtn>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>

            {/* ============================== MAIN PANEL */}
            <section
              className={`relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#050506] transition-[translate,opacity,filter] delay-150 duration-[1000ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${(entered || reduced) ? '' : 'translate-y-8 opacity-0 blur-[6px]'}`}
            >
              {view === 'workspace' ? (
                <>
                  {/* tab strip */}
                  <div className="relative flex h-10 shrink-0 items-stretch border-b border-white/[0.07]">
                    {!showSidebar && (
                      <IconBtn label="Show sidebar" onClick={() => setShowSidebar(true)} className="my-auto ml-1.5 hidden md:grid">
                        <PanelLeft className="size-3.5" />
                      </IconBtn>
                    )}
                    <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
                      <AnimatePresence initial={false}>
                        {tabs.map((t) => (
                          <motion.div
                            layout
                            key={t.id}
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.22 }}
                            data-demo={`tab-${t.id}`}
                            onClick={() => setActiveTab(t.id)}
                            onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
                            className={`group/tab relative flex max-w-[230px] min-w-[120px] shrink-0 cursor-pointer items-center gap-2 pr-2 pl-3 text-[12.5px] font-medium transition-colors ${
                              t.id === activeTab ? 'text-white' : 'text-[#8b8f98] hover:bg-white/[0.03] hover:text-[#c9ccd3]'
                            }`}
                          >
                            {t.id === activeTab && <motion.span layoutId="tab-bg" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-x-0 inset-y-1 rounded-md bg-white/[0.06]" />}
                            <span className="relative">{tabIcon(t)}</span>
                            <span className="relative truncate">{tabLabel(t)}</span>
                            <button
                              type="button"
                              aria-label={`Close ${tabLabel(t)}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                closeTab(t.id)
                              }}
                              className={`relative ml-auto grid size-4 shrink-0 cursor-pointer place-items-center rounded text-[#8b8f98] transition hover:bg-white/10 hover:text-white ${t.id === activeTab ? 'opacity-100' : 'opacity-0 group-hover/tab:opacity-100'}`}
                            >
                              <X className="size-3" />
                            </button>
                            {t.id === activeTab && <motion.span layoutId="tab-underline" className="absolute inset-x-3 bottom-0 h-0.5 rounded bg-[#dbe5f4]" />}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      <button
                        type="button"
                        aria-label="New tab"
                        data-demo="new-tab"
                        title="New tab (Ctrl T)"
                        onClick={() => setNewTabOpen((v) => !v)}
                        className={`grid w-9 shrink-0 cursor-pointer place-items-center transition hover:text-white ${newTabOpen ? 'text-white' : 'text-[#8b8f98]'}`}
                      >
                        <Plus className={`size-4 transition-transform duration-300 ${newTabOpen ? 'rotate-45' : ''}`} />
                      </button>
                    </div>

                    {/* run script */}
                    <div className="relative hidden items-center sm:flex">
                      <div className="flex h-7 items-center rounded-lg border border-white/[0.07] bg-white/[0.02]">
                        <button type="button" onClick={() => runScript(script)} className="flex h-full cursor-pointer items-center gap-1.5 rounded-l-lg px-2.5 text-[12.5px] font-medium text-white transition hover:bg-white/[0.06]">
                          <Play className="size-3 fill-current" /> {script}
                        </button>
                        <button type="button" aria-label="Choose script" onClick={() => setMenu(menu === 'run' ? null : 'run')} className="grid h-full w-6 cursor-pointer place-items-center rounded-r-lg border-l border-white/[0.07] text-[#8b8f98] transition hover:bg-white/[0.06] hover:text-white">
                          <ChevronDown className="size-3" />
                        </button>
                      </div>
                      <AnimatePresence>
                        {menu === 'run' && (
                          <Popover className="top-full right-0 mt-1.5 w-56">
                            {SCRIPTS.map((s) => (
                              <MenuItem key={s.id} onClick={() => runScript(s.id)} active={s.id === script}>
                                <Play className="size-3 text-[#8b8f98]" />
                                <span>
                                  <span className="block text-white">{s.label}</span>
                                  <span className="block font-mono text-[10.5px] text-[#6b6f78]">{s.desc}</span>
                                </span>
                                {s.id === script && <Check className="ml-auto size-3.5 text-white" />}
                              </MenuItem>
                            ))}
                          </Popover>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="flex items-center gap-1 pr-2 pl-1.5">
                      <IconBtn label="Toggle file panel" onClick={() => setShowFiles((s) => !s)} active={showFiles} className="hidden lg:grid">
                        <PanelRight className="size-3.5" />
                      </IconBtn>
                      <div className="ml-1 hidden items-center sm:flex">
                        <WinBtn label="Minimize" onClick={() => setWin('min')}>
                          <Minus className="size-3.5" />
                        </WinBtn>
                        <WinBtn label={tall ? 'Restore size' : 'Maximize'} onClick={() => setTall((v) => !v)}>
                          {tall ? <Square className="size-3" /> : <Maximize2 className="size-3" />}
                        </WinBtn>
                        <WinBtn label="Close" danger onClick={() => setWin('closed')}>
                          <X className="size-3.5" />
                        </WinBtn>
                      </div>
                    </div>

                    <AnimatePresence>{newTabOpen && <NewTabMenu onPick={pickNewTab} onClose={() => setNewTabOpen(false)} installed={installed} installing={installing} onInstall={install} />}</AnimatePresence>
                  </div>

                  <div className="relative flex min-h-0 flex-1">
                    {/* tab body */}
                    <div className="relative min-w-0 flex-1">
                      {/* quick actions, top-right like the app */}
                      <div className="absolute top-1.5 right-2 z-20 hidden items-center gap-0.5 sm:flex">
                        {(
                          [
                            ['chat', 'New chat', MessageSquarePlus],
                            ['term', 'New terminal', SquareTerminal],
                            ['split', 'Split view', LayoutPanelLeft],
                            ['settings', 'Settings', Settings],
                          ] as const
                        ).map(([k, label, Icon]) => (
                          <button key={k} type="button" title={label} aria-label={label} onClick={() => quickAction(k)} className="grid size-6 cursor-pointer place-items-center rounded-md text-[#6b6f78] transition hover:bg-white/[0.07] hover:text-white">
                            <Icon className="size-3.5" />
                          </button>
                        ))}
                      </div>

                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div key={tab.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }} className="absolute inset-0 flex flex-col">
                          {tab.kind === 'chat' && (
                            <>
                              <div
                                ref={scrollRef}
                                onWheel={(e) => {
                                  const el = e.currentTarget
                                  stickRef.current = e.deltaY > 0 && el.scrollHeight - el.scrollTop - el.clientHeight < 160
                                }}
                                className="min-h-0 flex-1 overflow-y-auto px-4 pt-8 pb-2 [scrollbar-color:rgba(255,255,255,0.12)_transparent] [scrollbar-width:thin] sm:px-6"
                              >
                                {msgs.length === 0 ? (
                                  <div className="flex h-full flex-col items-center justify-center text-center">
                                    <motion.div
                                      initial={{ scale: 0.7, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      transition={{ duration: 0.5, ease: EASE }}
                                      className="relative grid size-14 place-items-center rounded-full bg-white/[0.07]"
                                    >
                                      <span className="absolute inset-0 animate-ping rounded-full bg-white/[0.06] [animation-duration:2.8s]" />
                                      <MessageSquare className="size-6 text-white" />
                                    </motion.div>
                                    <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-5 font-display text-[22px] font-bold text-white">
                                      Start a chat with <span className="text-[#a9c4ec]">{AGENTS[chatAgent].chat}</span>
                                    </motion.p>
                                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.16 }} className="mt-1.5 max-w-sm text-[12.5px] text-[#8b8f98]">
                                      Ask {AGENTS[chatAgent].chat} to inspect code, explain output, or make a change.
                                    </motion.p>
                                    <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
                                      {SUGGESTIONS.map((s, i) => (
                                        <motion.button
                                          key={s}
                                          type="button"
                                          data-demo={`chip-${i}`}
                                          initial={{ opacity: 0, y: 8 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          transition={{ delay: 0.25 + i * 0.07 }}
                                          whileHover={{ y: -2 }}
                                          onClick={() => void send(s)}
                                          className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-[12px] text-[#c9ccd3] transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
                                        >
                                          <Sparkles className="size-3 text-[#a9c4ec]" />
                                          {s}
                                        </motion.button>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div data-demo="thread" className="mx-auto max-w-[680px] space-y-5">
                                    {msgs.map((m) =>
                                      m.role === 'user' ? (
                                        <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                                          <div className="max-w-[85%] rounded-2xl rounded-br-md border border-white/[0.08] bg-white/[0.07] px-3.5 py-2 text-[13px] leading-relaxed text-white">
                                            {m.text.split(/(@\S+)/).map((p, i) =>
                                              p.startsWith('@') ? (
                                                <span key={i} className="rounded bg-sky-400/15 px-1 font-mono text-[11.5px] text-[#a9c4ec]">
                                                  {p}
                                                </span>
                                              ) : (
                                                <span key={i}>{p}</span>
                                              ),
                                            )}
                                          </div>
                                        </motion.div>
                                      ) : (
                                        <motion.div key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
                                          <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                                            <AgentMark agent={m.agent} className="size-3.5" />
                                          </div>
                                          <div className="min-w-0 flex-1 space-y-2">
                                            <div className="flex items-center gap-2 text-[11.5px] text-[#8b8f98]">
                                              <span className="font-medium text-[#c9ccd3]">{AGENTS[m.agent].name}</span>
                                              <span className="flex items-center gap-1 font-mono text-[10.5px]">
                                                <GitBranch className="size-2.5" /> {m.wt}
                                              </span>
                                              {m.status === 'running' && m.steps.length === 0 && (
                                                <span className="flex items-center gap-1">
                                                  <span className="size-1 animate-bounce rounded-full bg-[#8b8f98]" />
                                                  <span className="size-1 animate-bounce rounded-full bg-[#8b8f98] [animation-delay:0.15s]" />
                                                  <span className="size-1 animate-bounce rounded-full bg-[#8b8f98] [animation-delay:0.3s]" />
                                                </span>
                                              )}
                                              {m.status === 'stopped' && <span className="text-rose-300">stopped</span>}
                                            </div>
                                            {m.steps.map((s, i) => (
                                              <StepView key={i} s={s} onApprove={(ok) => approvalRef.current?.(ok)} onOpenDiff={(p) => openTab({ id: `diff-${p}`, kind: 'diff', path: p })} />
                                            ))}
                                          </div>
                                        </motion.div>
                                      ),
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* composer */}
                              <div className="shrink-0 px-3 pb-2 sm:px-6">
                                <div className="mx-auto max-w-[720px]">
                                  <div className="relative rounded-[18px] border border-white/[0.12] bg-[#0b0c0e] shadow-[0_10px_40px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors focus-within:border-white/[0.28]">
                                    <AnimatePresence>
                                      {slashOpen && (
                                        <Popover className="bottom-full left-2 mb-2 w-64">
                                          {[
                                            ['/clear', 'Clear this conversation'],
                                            ['/worktree', 'Create a new worktree'],
                                            ['/settings', 'Open settings'],
                                            ['/help', 'What can I try?'],
                                          ]
                                            .filter(([c]) => c.startsWith(draft))
                                            .map(([c, d]) => (
                                              <MenuItem key={c} onClick={() => (setDraft(c + ' '), inputRef.current?.focus())}>
                                                <span className="font-mono text-white">{c}</span>
                                                <span className="ml-auto text-[11px] text-[#8b8f98]">{d}</span>
                                              </MenuItem>
                                            ))}
                                        </Popover>
                                      )}
                                    </AnimatePresence>
                                    <textarea
                                      ref={inputRef}
                                      data-demo="composer"
                                      rows={2}
                                      value={draft}
                                      onChange={(e) => {
                                        interacted.current = true
                                        setDraft(e.target.value)
                                      }}
                                      onKeyDown={onComposerKey}
                                      placeholder="Ask anything, @ to mention files, / for commands"
                                      className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[13.5px] text-white outline-none placeholder:text-[#6b6f78]"
                                    />
                                    <div className="flex items-center gap-1 px-2.5 pb-2.5">
                                      <div className="relative">
                                        <IconBtn label="Add" onClick={() => setMenu(menu === 'plus' ? null : 'plus')} active={menu === 'plus'}>
                                          <Plus className={`size-4 transition-transform ${menu === 'plus' ? 'rotate-45' : ''}`} />
                                        </IconBtn>
                                        <AnimatePresence>
                                          {menu === 'plus' && (
                                            <Popover className="bottom-full left-0 mb-2 w-56">
                                              <MenuItem onClick={() => (setDraft((d) => `${d}${d && !d.endsWith(' ') ? ' ' : ''}@src/cart/vat.ts `), closePopover(), inputRef.current?.focus())}>
                                                <Paperclip className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Mention a file</span>
                                              </MenuItem>
                                              <MenuItem onClick={() => (closePopover(), toast('Screenshot attached from the browser tab'))}>
                                                <ImageIcon className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Attach screenshot</span>
                                              </MenuItem>
                                              <MenuItem onClick={() => (closePopover(), addWorktree())}>
                                                <GitBranch className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Run in a new worktree</span>
                                              </MenuItem>
                                            </Popover>
                                          )}
                                        </AnimatePresence>
                                      </div>
                                      <div className="relative">
                                        <IconBtn label={access === 'full' ? 'Full access' : 'Ask first'} onClick={() => setMenu(menu === 'access' ? null : 'access')} active={menu === 'access'}>
                                          {access === 'full' ? <Shield className="size-3.5" /> : <ShieldCheck className="size-3.5 text-[#a9c4ec]" />}
                                        </IconBtn>
                                        <AnimatePresence>
                                          {menu === 'access' && (
                                            <Popover className="bottom-full left-0 mb-2 w-60">
                                              <MenuItem onClick={() => (setAccess('full'), closePopover(), toast('Full access: agent edits without asking'))} active={access === 'full'}>
                                                <Shield className="size-3.5 text-[#f5c26b]" />
                                                <span>
                                                  <span className="block text-white">Full access</span>
                                                  <span className="block text-[11px] text-[#8b8f98]">Agent edits files without asking</span>
                                                </span>
                                              </MenuItem>
                                              <MenuItem onClick={() => (setAccess('ask'), closePopover(), toast('Ask first: you approve every edit'))} active={access === 'ask'}>
                                                <ShieldCheck className="size-3.5 text-[#a9c4ec]" />
                                                <span>
                                                  <span className="block text-white">Ask first</span>
                                                  <span className="block text-[11px] text-[#8b8f98]">Approve every edit yourself</span>
                                                </span>
                                              </MenuItem>
                                            </Popover>
                                          )}
                                        </AnimatePresence>
                                      </div>
                                      <div className="relative ml-auto">
                                        <button
                                          type="button"
                                          onClick={() => setMenu(menu === 'model' ? null : 'model')}
                                          className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12.5px] transition hover:bg-white/[0.06]"
                                        >
                                          <AgentMark agent={chatAgent} className="size-3" />
                                          <span className="font-semibold text-white">{chatTab?.model}</span>
                                          <span className="hidden text-[#8b8f98] sm:inline">· {AGENTS[chatAgent].chat}</span>
                                          <ChevronDown className={`size-3 text-[#8b8f98] transition-transform ${menu === 'model' ? 'rotate-180' : ''}`} />
                                        </button>
                                        <AnimatePresence>
                                          {menu === 'model' && (
                                            <Popover className="right-0 bottom-full mb-2 max-h-72 w-60 overflow-y-auto">
                                              <p className="px-2.5 pt-1.5 pb-1 font-mono text-[9.5px] tracking-[0.14em] text-[#6b6f78] uppercase">{AGENTS[chatAgent].chat} models</p>
                                              {AGENTS[chatAgent].models.map((m) => (
                                                <MenuItem key={m} onClick={() => (patchTab((t) => ({ ...t, model: m })), closePopover())} active={m === chatTab?.model}>
                                                  <span className="text-white">{m}</span>
                                                  {m === chatTab?.model && <Check className="ml-auto size-3.5 text-white" />}
                                                </MenuItem>
                                              ))}
                                              <p className="mt-1 border-t border-white/[0.07] px-2.5 pt-2 pb-1 font-mono text-[9.5px] tracking-[0.14em] text-[#6b6f78] uppercase">Switch agent</p>
                                              {(['claude', 'codex', 'opencode', 'gemini', 'grok', 'copilot'] as AgentId[]).map((a) => (
                                                <MenuItem
                                                  key={a}
                                                  onClick={() => {
                                                    patchTab((t) => ({ ...t, agent: a, model: AGENTS[a].models[0] }))
                                                    closePopover()
                                                    toast(`Switched this tab to ${AGENTS[a].name}`)
                                                  }}
                                                  active={a === chatAgent}
                                                >
                                                  <AgentMark agent={a} />
                                                  <span className="text-white">{AGENTS[a].name}</span>
                                                  {a === chatAgent && <Check className="ml-auto size-3.5 text-white" />}
                                                </MenuItem>
                                              ))}
                                            </Popover>
                                          )}
                                        </AnimatePresence>
                                      </div>
                                      <IconBtn label="Dictate" onClick={() => void dictate()} active={dictating}>
                                        <span className="relative grid place-items-center">
                                          {dictating && <span className="absolute size-6 animate-ping rounded-full bg-rose-400/30" />}
                                          <Mic className={`size-3.5 ${dictating ? 'text-rose-300' : ''}`} />
                                        </span>
                                      </IconBtn>
                                      {busy && busyTab === tab.id ? (
                                        <button type="button" aria-label="Stop" onClick={stop} className="grid size-8 cursor-pointer place-items-center rounded-full bg-white text-black transition hover:scale-105">
                                          <Square className="size-3" fill="currentColor" />
                                        </button>
                                      ) : (
                                        <motion.button
                                          type="button"
                                          aria-label="Send"
                                          data-demo="send"
                                          whileTap={{ scale: 0.9 }}
                                          onClick={() => void send()}
                                          disabled={!draft.trim() || busy}
                                          className={`relative grid size-8 cursor-pointer place-items-center rounded-full transition-all disabled:cursor-default ${
                                            draft.trim() && !busy ? 'bg-white text-black shadow-[0_0_20px_rgba(219,229,244,0.45)] hover:scale-105' : 'bg-white/[0.14] text-[#c9ccd3]'
                                          }`}
                                        >
                                          {draft.trim() && !busy && !touched && <span className="absolute inset-0 animate-ping rounded-full bg-white/40" />}
                                          <ArrowUp className="relative size-4" />
                                        </motion.button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="mt-1.5 flex items-center gap-3 px-3 text-[11px] text-[#6b6f78]">
                                    <span className="flex items-center gap-1">
                                      <Layers className="size-3" /> acme-web
                                    </span>
                                    <span className="flex min-w-0 items-center gap-1 truncate">
                                      <Folder className="size-3 shrink-0" /> <span className="font-semibold text-[#9a9ea8]">{activeWt}</span> · {activeWt === 'main' ? 'Main checkout' : 'Worktree'}
                                    </span>
                                    <span className="hidden items-center gap-1 font-mono sm:flex">
                                      <GitBranch className="size-3" /> <span className="font-semibold text-[#9a9ea8]">{activeWt}</span>
                                    </span>
                                    {draft.trim() && !busy && (
                                      <span className="ml-auto hidden text-[#8b8f98] sm:block">
                                        <kbd className="rounded border border-white/10 px-1 font-mono">Enter</kbd> to send
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </>
                          )}

                          {tab.kind === 'browser' && <BrowserPane url={tab.url} onNavigate={(u) => setTabs((cur) => cur.map((t) => (t.id === tab.id && t.kind === 'browser' ? { ...t, url: u } : t)))} />}

                          {tab.kind === 'terminal' && (
                            <div className="flex min-h-0 flex-1 cursor-text flex-col bg-[#050506] font-mono text-[12px] leading-[1.65]" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
                              <div ref={termScrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 pt-8 pb-3 [scrollbar-width:thin]">
                                {(term[tab.id] ?? []).map((l, i) => (
                                  <motion.div
                                    key={i}
                                    initial={{ opacity: 0, x: -4 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.15, delay: Math.min(0.3, (i % 12) * 0.02) }}
                                    className={`whitespace-pre-wrap ${l.kind === 'in' ? 'text-white' : l.kind === 'err' ? 'text-rose-300' : l.kind === 'ok' ? 'text-emerald-300' : 'text-[#9a9ea8]'}`}
                                  >
                                    {l.kind === 'in' && <span className="text-sky-400">PS acme-web{l.wt && l.wt !== 'main' ? `@${l.wt}` : ''}&gt; </span>}
                                    {l.text}
                                  </motion.div>
                                ))}
                                <div className="flex items-center text-white">
                                  <span className="shrink-0 text-sky-400">PS acme-web{activeWt !== 'main' ? `@${activeWt}` : ''}&gt;&nbsp;</span>
                                  <input
                                    value={termInput}
                                    data-demo="term-input"
                                    onChange={(e) => setTermInput(e.target.value)}
                                    onKeyDown={(e) => onTermKey(e, tab.id)}
                                    spellCheck={false}
                                    aria-label="Terminal input"
                                    placeholder="type 'help'"
                                    className="min-w-0 flex-1 bg-transparent text-white caret-white outline-none placeholder:text-[#3d4048]"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {(tab.kind === 'file' || tab.kind === 'diff') && (
                            <div className="flex min-h-0 flex-1 flex-col">
                              <div className="flex h-8 shrink-0 items-center gap-2 border-b border-white/[0.06] px-4 pr-32 font-mono text-[11px] text-[#8b8f98]">
                                {tab.path.split('/').map((p, i, a) => (
                                  <span key={i} className={i === a.length - 1 ? 'text-[#c9ccd3]' : ''}>
                                    {p}
                                    {i < a.length - 1 && <span className="pl-2 text-[#4b4f58]">/</span>}
                                  </span>
                                ))}
                                {changes[tab.path] && (
                                  <span className={`ml-auto rounded px-1.5 ${changes[tab.path].status === 'A' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-200'}`}>
                                    {changes[tab.path].status === 'A' ? 'added' : 'modified'}
                                  </span>
                                )}
                              </div>
                              <div className="min-h-0 flex-1 overflow-auto py-2 [scrollbar-width:thin]">
                                {tab.kind === 'diff' && changes[tab.path] ? <DiffView diff={changes[tab.path].diff} /> : <CodeView code={changes[tab.path]?.content ?? FILES[tab.path] ?? ''} />}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      </AnimatePresence>

                      {/* floating layout button (toggles the files panel) */}
                      <motion.button
                        type="button"
                        aria-label="Toggle files panel"
                        title="Files & changes"
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setShowFiles((v) => !v)}
                        className={`absolute right-3 bottom-40 z-20 hidden size-10 cursor-pointer place-items-center rounded-xl border bg-[#0d0e11] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] transition-colors lg:grid ${
                          showFiles ? 'border-white/25 text-white' : 'border-white/[0.1] text-[#9a9ea8] hover:text-white'
                        }`}
                      >
                        <LayoutGrid className="size-4" />
                        {changeCount > 0 && !showFiles && <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-amber-300 font-mono text-[9px] font-bold text-black">{changeCount}</span>}
                      </motion.button>
                    </div>

                    {/* ============================== FILE PANEL */}
                    <AnimatePresence initial={false}>
                      {showFiles && (
                        <motion.aside
                          initial={{ width: 0, opacity: 0 }}
                          animate={{ width: 268, opacity: 1 }}
                          exit={{ width: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: EASE }}
                          className="hidden shrink-0 flex-col overflow-hidden border-l border-white/[0.07] bg-[#0a0b0d] lg:flex"
                        >
                          <div className="flex h-10 w-[268px] shrink-0 items-center gap-1 border-b border-white/[0.06] px-2">
                            {(['files', 'changes'] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setPanel(p)}
                                className={`relative grid h-full w-9 cursor-pointer place-items-center transition-colors ${panel === p ? 'text-white' : 'text-[#8b8f98] hover:text-white'}`}
                                aria-label={p === 'files' ? 'Files' : 'Changes'}
                              >
                                {p === 'files' ? <Files className="size-4" /> : <GitBranch className="size-4" />}
                                {p === 'changes' && changeCount > 0 && (
                                  <motion.span key={changeCount} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute top-1.5 right-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-amber-300 px-0.5 font-mono text-[8.5px] font-bold text-black">
                                    {changeCount}
                                  </motion.span>
                                )}
                                {panel === p && <motion.span layoutId="panel-tab" className="absolute inset-x-1.5 bottom-0 h-0.5 rounded bg-white" />}
                              </button>
                            ))}
                            <IconBtn label="Close panel" onClick={() => setShowFiles(false)} className="ml-auto">
                              <X className="size-3.5" />
                            </IconBtn>
                          </div>

                          {panel === 'files' ? (
                            <div className="flex min-h-0 w-[268px] flex-1 flex-col">
                              <div className="flex h-9 items-center gap-1 px-2 text-[12px] text-[#c9ccd3]">
                                <span className="mr-auto pl-1 font-mono">~/acme-web</span>
                                <IconBtn label="Collapse all" onClick={() => setOpen({})}>
                                  <ListFilter className="size-3.5" />
                                </IconBtn>
                                <IconBtn label="Refresh" onClick={() => toast('File tree refreshed')}>
                                  <RefreshCw className="size-3.5" />
                                </IconBtn>
                              </div>
                              <div className="mx-2 flex rounded-lg bg-white/[0.04] p-0.5 text-[12px]">
                                {(['names', 'contents'] as const).map((m) => (
                                  <button key={m} type="button" onClick={() => setFileMode(m)} className={`relative h-7 flex-1 cursor-pointer rounded-md capitalize transition-colors ${fileMode === m ? 'text-white' : 'text-[#8b8f98] hover:text-white'}`}>
                                    {fileMode === m && <motion.span layoutId="file-mode" className="absolute inset-0 rounded-md bg-white/[0.09]" />}
                                    <span className="relative">{m}</span>
                                  </button>
                                ))}
                              </div>
                              <label className="mx-2 mt-2 flex h-8 items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 text-[#8b8f98] focus-within:border-white/20">
                                <ListFilter className="size-3.5" />
                                <input value={fileQuery} onChange={(e) => setFileQuery(e.target.value)} placeholder={fileMode === 'names' ? 'Find files' : 'Search contents'} className="w-full bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#8b8f98]" />
                                {fileQuery && (
                                  <button type="button" aria-label="Clear" onClick={() => setFileQuery('')} className="cursor-pointer">
                                    <X className="size-3" />
                                  </button>
                                )}
                              </label>
                              <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-1.5 pb-3 [scrollbar-width:thin]">{renderTree(tree)}</div>
                            </div>
                          ) : (
                            <div className="flex min-h-0 w-[268px] flex-1 flex-col">
                              <div className="flex h-9 items-center px-3 text-[12px] text-[#c9ccd3]">
                                <span className="mr-auto">Changes · {activeWt}</span>
                                {changeCount > 0 && (
                                  <span className="font-mono text-[11px]">
                                    <span className="text-emerald-300">+{adds}</span> <span className="text-rose-300">−{dels}</span>
                                  </span>
                                )}
                              </div>
                              {changeCount === 0 ? (
                                <div className="px-4 pt-6 text-center text-[12px] text-[#6b6f78]">
                                  No changes yet.
                                  <br />
                                  Ask an agent to edit something.
                                </div>
                              ) : (
                                <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
                                  {Object.entries(changes).map(([p, c]) => (
                                    <motion.button
                                      key={p}
                                      type="button"
                                      initial={{ opacity: 0, x: 10 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      onClick={() => openTab({ id: `diff-${p}`, kind: 'diff', path: p })}
                                      className="block w-full cursor-pointer overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.02] text-left transition hover:border-white/15"
                                    >
                                      <div className="flex items-center gap-2 px-2.5 py-1.5 text-[12px]">
                                        <span className={`font-mono text-[10px] ${c.status === 'A' ? 'text-emerald-300' : 'text-amber-200'}`}>{c.status}</span>
                                        <span className="truncate text-[#c9ccd3]">{p.split('/').pop()}</span>
                                        <span className="ml-auto font-mono text-[10px]">
                                          <span className="text-emerald-300">+{c.diff.filter((l) => l.t === '+').length}</span> <span className="text-rose-300">−{c.diff.filter((l) => l.t === '-').length}</span>
                                        </span>
                                      </div>
                                      <div className="max-h-24 overflow-hidden border-t border-white/[0.05] py-1 [mask-image:linear-gradient(to_bottom,#000_60%,transparent)]">
                                        <DiffView diff={c.diff} compact />
                                      </div>
                                    </motion.button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toast(`Merged ${changeCount} file${changeCount > 1 ? 's' : ''} into ${activeWt}`)
                                      setChanges({})
                                      setTabs((cur) => cur.filter((t) => t.kind !== 'diff'))
                                      setActiveTab((cur) => (cur.startsWith('diff-') ? 'chat-1' : cur))
                                    }}
                                    className="mt-2 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white text-[12px] font-medium text-black transition hover:bg-white/90"
                                  >
                                    <Check className="size-3.5" /> Accept &amp; merge
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </motion.aside>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              ) : (
                <div className="relative min-h-0 flex-1">
                  <AnimatePresence mode="wait">
                    {view === 'tasks' && <TasksView key="tasks" worktrees={worktrees} onOpen={(b) => (worktrees.some((w) => w.branch === b) && setActiveWt(b), setView('workspace'))} />}
                    {view === 'automations' && <AutomationsView key="auto" toast={toast} />}
                    {view === 'mobile' && <MobileView key="mobile" />}
                  </AnimatePresence>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* ============================== STATUS BAR */}
      <footer
        className={`relative z-30 flex h-9 shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0a0b0d] px-2 text-[11.5px] text-[#9a9ea8] transition-[translate,opacity] delay-300 duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${(entered || reduced) ? '' : 'translate-y-5 opacity-0'}`}
      >
        <div className="relative flex min-w-0 items-center">
          <button
            type="button"
            onClick={() => setMenu(menu === 'usage' ? null : 'usage')}
            className={`flex h-7 cursor-pointer items-center gap-2 rounded-lg px-2 transition hover:bg-white/[0.05] ${menu === 'usage' ? 'bg-white/[0.05]' : ''}`}
          >
            <span className="text-[#8b8f98]">Used</span>
            <span className="h-3 w-px bg-white/15" />
            {usage.map((u, i) => (
              <span key={u.id} className={`items-center gap-1 font-semibold text-[#dfe1e6] tabular-nums ${i > 1 ? 'hidden sm:flex' : 'flex'}`}>
                <AgentMark agent={u.id} className="size-3" />
                <motion.span key={u.pct} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                  {u.pct}%
                </motion.span>
              </span>
            ))}
          </button>
          <button
            type="button"
            aria-label="Refresh usage"
            onClick={() => {
              setRefreshing(true)
              setTimeout(() => {
                setUsage((u) => u.map((x) => ({ ...x, pct: Math.max(0, Math.min(99, x.pct + Math.round((Math.random() - 0.5) * 4))) })))
                setRefreshing(false)
              }, 700)
            }}
            className="grid size-7 cursor-pointer place-items-center rounded-lg text-[#8b8f98] transition hover:bg-white/[0.05] hover:text-white"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <AnimatePresence>
            {menu === 'usage' && (
              <UsagePopover
                usage={usage}
                elapsed={elapsed}
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true)
                  setTimeout(() => setRefreshing(false), 700)
                }}
              />
            )}
          </AnimatePresence>
        </div>

        {/* center dock */}
        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 rounded-lg border border-white/[0.07] bg-black/40 px-1 py-0.5 md:flex">
          {(
            [
              ['workspace', 'Workspaces', Layers],
              ['tasks', 'Tasks', List],
              ['automations', 'Automations', CalendarClock],
              ['mobile', 'Vshu Mobile', Smartphone],
            ] as const
          ).map(([v, label, Icon]) => (
            <button key={v} type="button" title={label} aria-label={label} onClick={() => setView(v)} className={`relative grid size-7 cursor-pointer place-items-center rounded-md transition-colors ${view === v ? 'text-white' : 'text-[#8b8f98] hover:text-white'}`}>
              {view === v && <motion.span layoutId="dock-pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} className="absolute inset-0 rounded-md bg-white/[0.1]" />}
              <Icon className="relative size-3.5" />
              {v === 'tasks' && runningCount > 0 && <span className="absolute top-1 right-1 size-1.5 animate-pulse-dot rounded-full bg-sky-400" />}
            </button>
          ))}
          <div className="relative">
            <button type="button" aria-label="More" onClick={() => setMenu(menu === 'more' ? null : 'more')} className="grid size-7 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition hover:text-white">
              <Ellipsis className="size-3.5" />
            </button>
          </div>
          <div className="relative">
            <motion.button
              type="button"
              aria-label="Account"
              whileTap={{ scale: 0.9 }}
              onClick={() => setMenu(menu === 'account' ? null : 'account')}
              className={`ml-0.5 grid size-6 cursor-pointer place-items-center rounded-full text-[11px] font-bold transition ${view === 'settings' ? 'bg-white text-black' : 'bg-white/[0.14] text-white hover:bg-white/25'}`}
            >
              V
            </motion.button>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-0.5">
          <span className="mr-1 hidden items-center gap-1.5 lg:flex">
            <span className={`size-1.5 rounded-full ${busy || runningCount ? 'animate-pulse-dot bg-sky-400' : 'bg-emerald-400'}`} />
            {runningCount} running
          </span>
          <button
            type="button"
            title="Keep awake"
            aria-label="Keep awake"
            onClick={() => {
              setAwake((v) => !v)
              toast(awake ? 'Sleep allowed again' : 'Keeping this PC awake while agents run ☕')
            }}
            className={`hidden size-7 cursor-pointer place-items-center rounded-lg transition hover:bg-white/[0.05] sm:grid ${awake ? 'text-amber-300' : 'text-[#8b8f98] hover:text-white'}`}
          >
            <Coffee className="size-3.5" />
          </button>
          <div className="relative hidden sm:block">
            <button type="button" title="Shortcuts" onClick={() => setMenu(menu === 'keys' ? null : 'keys')} className="flex h-7 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-[#8b8f98] transition hover:bg-white/[0.05] hover:text-white">
              <Keyboard className="size-3.5" />
              <TerminalIcon className="size-3" />
            </button>
            <AnimatePresence>
              {menu === 'keys' && (
                <Popover className="right-0 bottom-full mb-2 w-56">
                  {[
                    ['Command palette', 'Ctrl K'],
                    ['New tab', 'Ctrl T'],
                    ['Settings', 'Ctrl ,'],
                    ['Send prompt', 'Enter'],
                    ['Close menus', 'Esc'],
                  ].map(([l, k]) => (
                    <div key={l} className="flex items-center px-2.5 py-1.5 text-[12px] text-[#c9ccd3]">
                      {l}
                      <kbd className="ml-auto rounded border border-white/10 px-1.5 font-mono text-[10px] text-[#8b8f98]">{k}</kbd>
                    </div>
                  ))}
                </Popover>
              )}
            </AnimatePresence>
          </div>
          <button type="button" title="MCP servers" onClick={() => openSettings('mcp')} className="flex h-7 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-[#8b8f98] transition hover:bg-white/[0.05] hover:text-white">
            <Plug className="size-3.5" /> 0
          </button>
          <div className="relative">
            <button type="button" title="Updates" onClick={() => setMenu(menu === 'downloads' ? null : 'downloads')} className="flex h-7 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-[#8b8f98] transition hover:bg-white/[0.05] hover:text-white">
              <Download className="size-3.5" /> <span className={updates ? 'text-white' : ''}>{updates}</span>
            </button>
            <AnimatePresence>
              {menu === 'downloads' && (
                <Popover className="right-0 bottom-full mb-2 w-64">
                  <p className="px-2.5 pt-1.5 pb-1 text-[12px] font-semibold text-white">{updates ? `${updates} agent updates` : 'Everything is up to date'}</p>
                  {(['claude', 'codex', 'opencode', 'gemini', 'grok', 'copilot'] as AgentId[]).slice(0, updates).map((a) => (
                    <div key={a} className="flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[#c9ccd3]">
                      <AgentMark agent={a} /> {AGENTS[a].name}
                      <span className="ml-auto font-mono text-[10px] text-emerald-300">new</span>
                    </div>
                  ))}
                  {updates > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(null)
                        toast('Updating 6 agent CLIs…')
                        const id = setInterval(
                          () =>
                            setUpdates((u) => {
                              if (u <= 1) {
                                clearInterval(id)
                                toast('All agents up to date ✓')
                                return 0
                              }
                              return u - 1
                            }),
                          380,
                        )
                      }}
                      className="m-1 flex h-7 w-[calc(100%-0.5rem)] cursor-pointer items-center justify-center rounded-md bg-white text-[12px] font-medium text-black transition hover:bg-white/90"
                    >
                      Update all
                    </button>
                  )}
                </Popover>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* dock popovers live at footer level so they can escape the dock's clipping */}
        <AnimatePresence>
          {menu === 'more' && (
            <Popover className="bottom-full left-1/2 mb-2 w-52 -translate-x-1/2">
              <MenuItem onClick={() => openSettings('general')}>
                <Settings className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Settings</span>
                <kbd className="ml-auto font-mono text-[10px] text-[#6b6f78]">Ctrl ,</kbd>
              </MenuItem>
              <MenuItem onClick={() => (closePopover(), setPalette(true), setPaletteQ(''))}>
                <CommandIcon className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Command palette</span>
                <kbd className="ml-auto font-mono text-[10px] text-[#6b6f78]">Ctrl K</kbd>
              </MenuItem>
              <MenuItem onClick={() => openSettings('onboarding')}>
                <Sparkles className="size-3.5 text-[#8b8f98]" /> <span className="text-white">Onboarding checklist</span>
              </MenuItem>
              <MenuItem onClick={() => (closePopover(), setWizard(true))}>
                <Plus className="size-3.5 text-[#8b8f98]" /> <span className="text-white">New bot</span>
              </MenuItem>
            </Popover>
          )}
          {menu === 'account' && (
            <Popover className="bottom-full left-1/2 mb-2 w-56 -translate-x-1/2">
              <div className="flex items-center gap-2.5 px-2.5 py-2">
                <span className="grid size-7 place-items-center rounded-full bg-white text-[12px] font-bold text-black">V</span>
                <span>
                  <span className="block text-[12.5px] text-white">you@example.com</span>
                  <span className="block text-[11px] text-[#8b8f98]">Vshu Pro</span>
                </span>
              </div>
              <MenuItem onClick={() => openSettings('account')}>
                <span className="text-white">Vshu Account</span>
              </MenuItem>
              <MenuItem onClick={() => openSettings('providers')}>
                <span className="text-white">AI Provider Accounts</span>
              </MenuItem>
              <MenuItem onClick={() => openSettings('general')}>
                <span className="text-white">All settings</span>
              </MenuItem>
            </Popover>
          )}
        </AnimatePresence>
      </footer>

      {/* click-away layer for status/sidebar popovers */}
      {menu && menu !== 'model' && menu !== 'access' && menu !== 'plus' && <button type="button" aria-label="Close menu" className="absolute inset-0 z-20 cursor-default" onClick={closePopover} />}

      {/* ============================== COMMAND PALETTE */}
      <AnimatePresence>
        {palette && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 flex items-start justify-center bg-black/55 pt-20 backdrop-blur-[2px]" onClick={() => setPalette(false)}>
            <motion.div
              initial={{ y: -12, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: -8, scale: 0.98, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[min(460px,90%)] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#111215] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
            >
              <label className="flex h-11 items-center gap-2.5 border-b border-white/[0.07] px-3.5">
                <Search className="size-4 text-[#8b8f98]" />
                <input
                  autoFocus
                  value={paletteQ}
                  onChange={(e) => setPaletteQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredPalette[0]) runPalette(filteredPalette[0].key)
                  }}
                  placeholder="Search commands, tabs, settings…"
                  className="w-full bg-transparent text-[13.5px] text-white outline-none placeholder:text-[#6b6f78]"
                />
              </label>
              <div className="max-h-72 overflow-y-auto p-1.5">
                {filteredPalette.map((p, i) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => runPalette(p.key)}
                    className={`flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-[12.5px] transition-colors hover:bg-white/[0.07] ${i === 0 ? 'bg-white/[0.05] text-white' : 'text-[#c9ccd3]'}`}
                  >
                    {p.label}
                    <span className="ml-auto font-mono text-[10.5px] text-[#6b6f78]">{p.hint}</span>
                  </button>
                ))}
                {filteredPalette.length === 0 && <p className="px-3 py-4 text-center text-[12px] text-[#6b6f78]">No commands match</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================== BOT WIZARD */}
      <AnimatePresence>
        {wizard && (
          <BotWizard
            onClose={() => setWizard(false)}
            onCreate={(b) => {
              setBots((x) => [...x, b])
              setWizard(false)
              setBotsOpen(true)
              toast(`${b.name} is online on ${b.channel} 🎉`)
            }}
          />
        )}
      </AnimatePresence>

      {/* ============================== MINIMIZED / CLOSED */}
      <AnimatePresence>
        {win !== 'normal' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[60] grid place-items-center bg-black/90 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} className="text-center">
              <motion.img src="/assets/vshu-mark.webp" alt="" animate={{ y: [0, -6, 0] }} transition={{ duration: 2, repeat: Infinity }} className="mx-auto size-14 rounded-2xl" />
              <p className="mt-4 text-[15px] font-semibold text-white">{win === 'min' ? 'Vshu is minimized' : 'Vshu closed to the tray'}</p>
              <p className="mt-1 text-[12.5px] text-[#8b8f98]">{runningCount ? `${runningCount} agents keep running in the background.` : 'Agents keep running in the background.'}</p>
              <button type="button" onClick={() => setWin('normal')} className="mt-4 h-9 cursor-pointer rounded-full bg-white px-5 text-[12.5px] font-medium text-black transition hover:scale-105">
                {win === 'min' ? 'Restore window' : 'Reopen Vshu'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================== AUTOPLAY */}
      <AnimatePresence>
        {demoOn && onScreen && (
          <motion.div
            key="autoplay-badge"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-none absolute top-2.5 left-1/2 z-[64] hidden -translate-x-1/2 items-center gap-2 rounded-full border border-white/[0.1] bg-[#0d0e11]/90 px-3 py-1 text-[11px] text-[#9a9ea8] backdrop-blur lg:flex"
          >
            <span className="size-1.5 animate-pulse-dot rounded-full bg-[#dbe5f4]" />
            Replaying a session · click anywhere to take over
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {ghost.on && demoOn && (
          <motion.div
            key="ghost"
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 z-[66]"
            initial={{ opacity: 0, x: ghost.x, y: ghost.y, scale: 0.6 }}
            animate={{ opacity: 1, x: ghost.x, y: ghost.y, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{
              x: { type: 'spring', stiffness: 80, damping: 17, mass: 0.9 },
              y: { type: 'spring', stiffness: 80, damping: 17, mass: 0.9 },
              opacity: { duration: 0.3 },
              scale: { duration: 0.3 },
            }}
          >
            {ghost.tap > 0 && (
              <motion.span
                key={`ripple-${ghost.tap}`}
                className="absolute -top-4 -left-4 size-8 rounded-full border border-[#dbe5f4]/80 bg-[#dbe5f4]/10"
                initial={{ scale: 0.2, opacity: 1 }}
                animate={{ scale: 2, opacity: 0 }}
                transition={{ duration: 0.65, ease: EASE }}
              />
            )}
            <motion.svg
              key={`ptr-${ghost.tap}`}
              width="22"
              height="24"
              viewBox="0 0 22 24"
              className="relative -top-0.5 -left-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
              initial={{ scale: ghost.tap ? 0.78 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 14 }}
              style={{ transformOrigin: '2px 2px' }}
            >
              <path d="M2 1.5 L2 19 L6.6 14.9 L9.8 21.8 L12.9 20.4 L9.8 13.7 L16 13.4 Z" fill="#fff" stroke="#0b0c0e" strokeWidth="1.3" strokeLinejoin="round" />
            </motion.svg>
            <span className="absolute top-5 left-4 rounded-full bg-[#dbe5f4] px-1.5 py-px text-[10px] font-semibold whitespace-nowrap text-black shadow-[0_4px_14px_rgba(0,0,0,0.5)]">
              autoplay
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================== TOASTS */}
      <div className="pointer-events-none absolute right-3 bottom-14 z-[70] flex flex-col items-end gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20 }}
              className="rounded-xl border border-white/[0.1] bg-[#16171b]/95 px-3 py-2 text-[12px] text-[#e6e7ea] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)] backdrop-blur"
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

/* -------------------------------------------------------- small pieces */

function SectionHeader({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <div className="flex h-8 items-center gap-0.5 px-1">
      <button type="button" onClick={onToggle} className="flex cursor-pointer items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#8b8f98] uppercase transition hover:text-white">
        <span className="h-px w-2 bg-current" />
        {label}
        <ChevronDown className={`size-3 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
      </button>
      <div className="ml-auto flex items-center">{children}</div>
    </div>
  )
}

function WinBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-7 w-8 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition-colors ${danger ? 'hover:bg-rose-500/80 hover:text-white' : 'hover:bg-white/[0.08] hover:text-white'}`}
    >
      {children}
    </button>
  )
}
