import { AnimatePresence, motion } from 'framer-motion'
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  GitBranch,
  Globe,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  SquareTerminal,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AGENTS, AGENT_ORDER, type AgentId, EASE } from './data'
import { AgentMark } from './parts'

/* ---------------------------------------------------------- new-tab menu */

export type NewTabAction =
  | { kind: 'agent'; agent: AgentId; model?: string }
  | { kind: 'powershell' }
  | { kind: 'terminal' }
  | { kind: 'git' }
  | { kind: 'browser' }
  | { kind: 'file' }
  | { kind: 'mobile' }
  | { kind: 'settings' }

const QUICK = [
  { kind: 'powershell', label: 'PowerShell', icon: SquareTerminal, cls: 'text-sky-400' },
  { kind: 'terminal', label: 'Terminal', icon: TerminalIcon, cls: 'text-[#c9ccd3]' },
  { kind: 'git', label: 'Git changes', icon: GitBranch, cls: 'text-orange-400' },
  { kind: 'browser', label: 'Browser', icon: Globe, cls: 'text-[#c9ccd3]' },
  { kind: 'file', label: 'New file', icon: FilePlus2, cls: 'text-[#c9ccd3]' },
  { kind: 'mobile', label: 'Mobile', icon: Smartphone, cls: 'text-[#c9ccd3]' },
] as const

export function NewTabMenu({
  onPick,
  onClose,
  installed,
  installing,
  onInstall,
}: {
  onPick: (a: NewTabAction) => void
  onClose: () => void
  installed: Record<AgentId, boolean>
  installing: AgentId | null
  onInstall: (a: AgentId) => void
}) {
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState<AgentId | null>(null)
  const [hi, setHi] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => inputRef.current?.focus(), [])

  const agents = AGENT_ORDER.filter((a) => AGENTS[a].name.toLowerCase().includes(q.toLowerCase()))
  const quick = QUICK.filter((x) => !q || x.label.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98 }}
        transition={{ duration: 0.18, ease: EASE }}
        style={{ transformOrigin: 'top left' }}
        className="absolute top-10 left-1/2 z-50 flex max-h-[min(470px,62vh)] w-[min(330px,calc(100%-1rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#111215]/98 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.95)] backdrop-blur"
      >
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setHi(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setHi((h) => Math.min(agents.length - 1, h + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setHi((h) => Math.max(0, h - 1))
            } else if (e.key === 'Enter' && agents[hi]) {
              const a = agents[hi]
              if (installed[a]) onPick({ kind: 'agent', agent: a })
              else onInstall(a)
            } else if (e.key === 'Escape') onClose()
          }}
          placeholder="Search open tabs, history, files, URLs, agents…"
          className="h-10 shrink-0 border-b border-white/[0.07] bg-transparent px-3.5 text-[12.5px] text-white outline-none placeholder:text-[#8b8f98]"
        />
        {quick.length > 0 && (
          <div className="flex shrink-0 items-center gap-0.5 border-b border-white/[0.07] px-2 py-1.5">
            {quick.map((x, i) => (
              <motion.button
                key={x.kind}
                type="button"
                title={x.label}
                aria-label={x.label}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.025 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => onPick({ kind: x.kind })}
                className="grid size-8 cursor-pointer place-items-center rounded-md transition-colors hover:bg-white/[0.08]"
              >
                <x.icon className={`size-4 ${x.cls}`} />
              </motion.button>
            ))}
            <button type="button" title="Settings" aria-label="Settings" onClick={() => onPick({ kind: 'settings' })} className="ml-auto grid size-8 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition hover:bg-white/[0.08] hover:text-white">
              <Settings className="size-4" />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-1 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin]">
          {agents.map((a, i) => {
            const info = AGENTS[a]
            const isInstalled = installed[a]
            const open = expanded === a
            return (
              <div key={a}>
                <div
                  onMouseEnter={() => setHi(i)}
                  className={`group flex h-10 items-center rounded-lg transition-colors ${hi === i ? 'bg-white/[0.06]' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => (isInstalled ? onPick({ kind: 'agent', agent: a }) : onInstall(a))}
                    className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 pl-2.5 text-left"
                  >
                    <AgentMark agent={a} className="size-4" />
                    <span className="truncate text-[13px] font-semibold text-white">{info.name}</span>
                    {!isInstalled && (
                      <span className="ml-auto flex shrink-0 items-center gap-1.5 pr-1 text-[11.5px] text-[#8b8f98]">
                        {installing === a ? (
                          <>
                            <LoaderCircle className="size-3 animate-spin text-sky-300" /> Installing…
                          </>
                        ) : (
                          'Install required'
                        )}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`${info.name} models`}
                    onClick={() => setExpanded(open ? null : a)}
                    className="grid h-full w-9 shrink-0 cursor-pointer place-items-center border-l border-white/[0.06] text-[#8b8f98] transition hover:text-white"
                  >
                    <ChevronRight className={`size-3.5 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                  </button>
                </div>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden pl-8">
                      {info.models.map((m) => (
                        <button
                          key={m}
                          type="button"
                          disabled={!isInstalled}
                          onClick={() => onPick({ kind: 'agent', agent: a, model: m })}
                          className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2.5 text-left text-[12px] text-[#c9ccd3] transition hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {m}
                          <span className="ml-auto font-mono text-[10px] text-[#6b6f78]">new chat</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          {agents.length === 0 && <p className="px-3 py-5 text-center text-[12px] text-[#6b6f78]">No agents match “{q}”</p>}
        </div>
        <button type="button" onClick={() => onPick({ kind: 'settings' })} className="flex h-10 shrink-0 cursor-pointer items-center gap-2.5 border-t border-white/[0.07] px-3.5 text-[13px] font-semibold text-white transition hover:bg-white/[0.05]">
          <Settings className="size-4 text-[#8b8f98]" /> Agent settings…
        </button>
      </motion.div>
    </>
  )
}

/* ------------------------------------------------------------- bot wizard */

const TEMPLATES = [
  { id: 'Teammate', desc: 'Answers questions and runs agents on request', icon: Bot },
  { id: 'CI Fixer', desc: 'Watches CI and opens fix PRs', icon: RefreshCw },
  { id: 'PR Reviewer', desc: 'Reviews every PR with two agents', icon: GitBranch },
] as const

const CHANNELS = ['Slack', 'Telegram', 'Discord', 'Vshu Mobile'] as const

export function BotWizard({ onClose, onCreate }: { onClose: () => void; onCreate: (b: { name: string; channel: string; template: string }) => void }) {
  const [step, setStep] = useState(0)
  const [template, setTemplate] = useState<string>('Teammate')
  const [channel, setChannel] = useState<string>('Slack')
  const [name, setName] = useState('Ada')
  const [creating, setCreating] = useState(false)

  const next = () => {
    if (step < 2) return setStep((s) => s + 1)
    setCreating(true)
    setTimeout(() => onCreate({ name: name.trim() || 'Ada', channel, template }), 1200)
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-[3px]" onClick={onClose}>
      <motion.div
        initial={{ y: 16, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 10, scale: 0.97, opacity: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#111215] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95)]"
      >
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
          <div className="flex -space-x-1.5">
            {['#7dd3fc', '#f5c26b', '#f9a8d4'].map((c) => (
              <span key={c} className="size-5 rounded-full border-2 border-[#111215]" style={{ background: c }} />
            ))}
          </div>
          <p className="text-[13.5px] font-semibold text-white">New bot</p>
          <div className="ml-auto flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} animate={{ width: i === step ? 16 : 6, opacity: i <= step ? 1 : 0.3 }} className="h-1.5 rounded-full bg-white" />
            ))}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="ml-2 grid size-6 cursor-pointer place-items-center rounded-md text-[#8b8f98] transition hover:bg-white/[0.07] hover:text-white">
            <X className="size-3.5" />
          </button>
        </div>
        <div className="relative h-[230px] overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="absolute inset-0 p-4">
              {step === 0 && (
                <>
                  <p className="mb-3 text-[12px] text-[#8b8f98]">Pick what your bot does</p>
                  <div className="space-y-2">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTemplate(t.id)}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${template === t.id ? 'border-white/30 bg-white/[0.07]' : 'border-white/[0.07] hover:border-white/15'}`}
                      >
                        <t.icon className="size-4 text-white" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-medium text-white">{t.id}</span>
                          <span className="block text-[11.5px] text-[#8b8f98]">{t.desc}</span>
                        </span>
                        {template === t.id && <Check className="size-4 text-white" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <p className="mb-3 text-[12px] text-[#8b8f98]">Where should people talk to it?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {CHANNELS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setChannel(c)}
                        className={`flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border text-[12.5px] transition-colors ${channel === c ? 'border-white/30 bg-white/[0.07] text-white' : 'border-white/[0.07] text-[#9a9ea8] hover:text-white'}`}
                      >
                        <MessageCircle className="size-4" />
                        {c}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <p className="mb-3 text-[12px] text-[#8b8f98]">Give it a name</p>
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && next()}
                    className="h-10 w-full rounded-lg border border-white/[0.12] bg-black/50 px-3 text-[14px] text-white outline-none focus:border-white/30"
                  />
                  <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[12px] text-[#c9ccd3]">
                    <span className="font-semibold text-white">{name || 'Ada'}</span> · {template} on {channel}
                    <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[#8b8f98]">
                      <Send className="size-3" /> “@{(name || 'Ada').toLowerCase()} fix the flaky checkout test”
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-2 border-t border-white/[0.07] px-4 py-3">
          {step > 0 && (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] text-[#c9ccd3] transition hover:bg-white/[0.06]">
              <ChevronLeft className="size-3.5" /> Back
            </button>
          )}
          <button
            type="button"
            onClick={next}
            disabled={creating}
            className="ml-auto flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12.5px] font-medium text-black transition hover:bg-white/90"
          >
            {creating && <LoaderCircle className="size-3.5 animate-spin" />}
            {step < 2 ? 'Continue' : creating ? 'Creating…' : 'Create bot'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* --------------------------------------------------------- usage popover */

export type Usage = { id: AgentId; label: string; pct: number; reset: number }

function fmtReset(s: number) {
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`
}

export function UsagePopover({ usage, elapsed, onRefresh, refreshing }: { usage: Usage[]; elapsed: number; onRefresh: () => void; refreshing: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={{ duration: 0.16 }}
      style={{ transformOrigin: 'bottom left' }}
      className="absolute bottom-full left-0 z-50 mb-2 w-[280px] overflow-hidden rounded-xl border border-white/[0.1] bg-[#121316] p-3 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.95)]"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12.5px] font-semibold text-white">Usage limits</span>
        <button type="button" onClick={onRefresh} className="flex cursor-pointer items-center gap-1 text-[11px] text-[#8b8f98] transition hover:text-white">
          <RefreshCw className={`size-3 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      <div className="space-y-3">
        {usage.map((u, i) => (
          <div key={u.id}>
            <div className="flex items-center gap-2 text-[12px]">
              <AgentMark agent={u.id} className="size-3.5" />
              <span className="flex-1 text-[#e6e7ea]">{u.label}</span>
              <span className="font-mono text-[10.5px] text-[#6b6f78] tabular-nums">resets {fmtReset(Math.max(0, u.reset - elapsed))}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${u.pct}%` }}
                  transition={{ duration: 0.7, delay: i * 0.05, ease: EASE }}
                  className={`h-full rounded-full ${u.pct > 80 ? 'bg-rose-400' : u.pct > 55 ? 'bg-amber-300' : 'bg-[#dbe5f4]'}`}
                />
              </div>
              <span className="w-8 text-right font-mono text-[11px] text-white tabular-nums">{u.pct}%</span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
