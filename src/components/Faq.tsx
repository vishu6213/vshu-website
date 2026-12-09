import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion'
import { Plus, Search, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { LINKS } from '../lib/links'
import { useInView, useReduced } from '../lib/motion'
import { SectionHead } from './ui'

type Cat = 'basics' | 'agents' | 'worktrees' | 'remote'

interface FaqItem {
  slug: string
  cat: Cat
  q: string
  a: string[]
  snippet?: { title: string; lines: string[] }
}

const EASE = [0.16, 1, 0.3, 1] as const

const CATS: { id: Cat | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'basics', label: 'Basics' },
  { id: 'agents', label: 'Agents & accounts' },
  { id: 'worktrees', label: 'Worktrees & safety' },
  { id: 'remote', label: 'Browser & remote' },
]

const FAQ: FaqItem[] = [
  {
    slug: 'what-is-vshu',
    cat: 'basics',
    q: 'What is Vshu, exactly?',
    a: [
      'A fast desktop ADE (Agentic Development Environment) for running many AI coding agents in parallel.',
      'Every task gets its own Git worktree with a Native Chat or live terminal, a built-in browser and a unified diff viewer, so agents work side by side without overwriting each other’s files.',
      'Chat renders tool calls, diffs and diagrams with @ file mentions and / commands; Terminal runs the agent’s full interactive PTY. You can split both side by side.',
    ],
  },
  {
    slug: 'cost',
    cat: 'basics',
    q: 'Does Vshu cost anything on top of my agents?',
    a: [
      'Vshu adds zero model markup. There is no proxy between you and your provider.',
      'You keep paying only for the agent plans you already have, and Vshu shows their usage meters and reset timers in one place.',
    ],
  },
  {
    slug: 'subscription',
    cat: 'agents',
    q: 'Do I need another AI subscription?',
    a: [
      'No. Vshu launches the agent CLIs you already use, under your own accounts.',
      'Claude Code, Codex, OpenCode, Antigravity, Gemini CLI and 35+ more ship preconfigured, and a 1-click installer sets up supported agents for you.',
    ],
  },
  {
    slug: 'custom-agent',
    cat: 'agents',
    q: 'Can I use an agent that isn’t on the list?',
    a: [
      'Yes. Anything that runs in a terminal works: set its command in Settings → Agents and it gets a worktree, a tab and live status like the built-in ones.',
    ],
    snippet: {
      title: 'Settings → Agents',
      lines: ['name     my-agent', 'command  my-agent', 'view     terminal', '✓ added · available in the + menu'],
    },
  },
  {
    slug: 'sandbox',
    cat: 'worktrees',
    q: 'Is a worktree a sandbox?',
    a: [
      'A Git worktree isolates files and branches on disk so parallel agents never collide, but processes still run on your machine.',
      'Choose Automatic or Manual approval under Settings → Agents → Agent Permissions at any time, and nothing lands until you’ve reviewed the diff.',
    ],
  },
  {
    slug: 'repository',
    cat: 'worktrees',
    q: 'What happens to my repository?',
    a: [
      'Worktrees are standard Git checkouts on disk, so you can open or commit from them normally.',
      'Add a vshu.yaml in your repo root to copy .env files or install dependencies whenever a new worktree spins up.',
    ],
    snippet: {
      title: 'vshu.yaml',
      lines: ['setup:', '  copy: [.env, .env.local]', '  run: npm install', '✓ worktree feat/checkout-vat ready'],
    },
  },
  {
    slug: 'browser',
    cat: 'remote',
    q: 'Can agents drive a browser?',
    a: [
      'Yes. Every worktree has an embedded Chromium pane, and the live-cursor Chrome extension lets agents work in your logged-in Chrome tabs.',
      'Agents navigate, read the page as element refs, click, fill and screenshot through the vshu CLI.',
    ],
    snippet: {
      title: 'terminal',
      lines: [
        '$ vshu goto --url http://localhost:5173/login',
        '$ vshu snapshot',
        '@e1 textbox "Email"   @e3 button "Sign in"',
        '$ vshu click --element @e3',
        '✓ navigated → /app',
      ],
    },
  },
  {
    slug: 'phone-remote',
    cat: 'remote',
    q: 'Can I run agents elsewhere and approve from my phone?',
    a: [
      'Worktrees can live on this machine, in WSL, on an SSH host or on an always-on Vshu server.',
      'With Vshu Mobile (Android APK), scan the QR code in Settings → Mobile over LAN or Tailscale to watch live output, review diffs and approve or reply from your phone.',
    ],
  },
  {
    slug: 'install',
    cat: 'basics',
    q: 'What do I need, and how do updates work?',
    a: [
      'Windows 10 or 11 and a Git repository. Download the installer and you’re running in seconds.',
      'Vshu checks for new releases in the background and keeps itself up to date.',
    ],
  },
]

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const parts: ReactNode[] = []
  let from = 0
  let at = lower.indexOf(needle)
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(
      <mark key={at} className="rounded-[3px] bg-accent/25 px-0.5 text-white">
        {text.slice(at, at + q.length)}
      </mark>,
    )
    from = at + q.length
    at = lower.indexOf(needle, from)
  }
  parts.push(text.slice(from))
  return <>{parts}</>
}

function CountTo({ to, reduced }: { to: number; reduced: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref)
  const mv = useMotionValue(reduced ? to : 0)
  const label = useTransform(mv, (v) => String(Math.round(v)).padStart(2, '0'))
  useEffect(() => {
    if (!inView || reduced) return
    const c = animate(mv, to, { duration: 1.2, ease: EASE })
    return () => c.stop()
  }, [inView, reduced, to, mv])
  return <motion.span ref={ref}>{label}</motion.span>
}

function initialOpen(): string | null {
  if (typeof window === 'undefined') return FAQ[0].slug
  const h = window.location.hash.replace('#faq-', '')
  return FAQ.some((f) => f.slug === h) ? h : FAQ[0].slug
}

function Snippet({ snippet, base, reduced }: { snippet: NonNullable<FaqItem['snippet']>; base: number; reduced: boolean }) {
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: reduced ? 0 : base, ease: EASE }}
      className="mt-4 overflow-hidden rounded-xl border border-line bg-black/50"
    >
      <div className="flex items-center gap-1.5 border-b border-line px-3 py-2">
        <span className="size-2 rounded-full bg-white/15" />
        <span className="size-2 rounded-full bg-white/15" />
        <span className="size-2 rounded-full bg-white/15" />
        <span className="ml-2 font-mono text-[10.5px] text-faint">{snippet.title}</span>
      </div>
      <div className="overflow-x-auto px-3 py-2.5 font-mono text-[11.5px] leading-[1.75] sm:text-[12px]">
        {snippet.lines.map((l, k) => (
          <motion.div
            key={l}
            initial={reduced ? false : { opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: reduced ? 0 : base + 0.15 + k * 0.14, duration: 0.3 }}
            className={`whitespace-pre ${l.startsWith('✓') ? 'text-accent-hi' : l.startsWith('$') ? 'text-white' : 'text-dim'}`}
          >
            {l}
            {k === snippet.lines.length - 1 && !reduced && (
              <span className="ml-1 inline-block h-3 w-1.5 translate-y-0.5 animate-blink bg-accent/80" />
            )}
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}

function Helpful({ vote, onVote, reduced, delay }: { vote?: 'up' | 'down'; onVote: (v: 'up' | 'down') => void; reduced: boolean; delay: number }) {
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: reduced ? 0 : delay }}
      className="mt-5 flex min-h-7 items-center gap-2 font-mono text-[11px] text-faint"
    >
      <AnimatePresence mode="wait" initial={false}>
        {vote ? (
          <motion.span key="thanks" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-accent-hi">
            {vote === 'up' ? '✓ Glad it helped.' : '✓ Thanks, we’ll make this clearer.'}
          </motion.span>
        ) : (
          <motion.span key="ask" exit={{ opacity: 0, y: -6 }} className="flex items-center gap-2">
            Was this helpful?
            {(['up', 'down'] as const).map((v) => (
              <motion.button
                key={v}
                type="button"
                whileHover={reduced ? undefined : { scale: 1.12 }}
                whileTap={reduced ? undefined : { scale: 0.85, rotate: v === 'up' ? -12 : 12 }}
                onClick={() => onVote(v)}
                aria-label={v === 'up' ? 'Yes, helpful' : 'No, not helpful'}
                className="grid size-7 cursor-pointer place-items-center rounded-full border border-line text-dim transition-colors hover:border-line-strong hover:text-white"
              >
                {v === 'up' ? <ThumbsUp className="size-3.5" /> : <ThumbsDown className="size-3.5" />}
              </motion.button>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function FaqRow({
  item,
  index,
  open,
  query,
  reduced,
  vote,
  onToggle,
  onVote,
}: {
  item: FaqItem
  index: number
  open: boolean
  query: string
  reduced: boolean
  vote: 'up' | 'down' | undefined
  onToggle: () => void
  onVote: (v: 'up' | 'down') => void
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const onMove = (e: ReactPointerEvent) => {
    const el = rowRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  const panelId = `faq-panel-${item.slug}`
  const btnId = `faq-${item.slug}`
  const lineDelay = (i: number) => (reduced ? 0 : 0.12 + i * 0.09)
  const afterText = 0.2 + item.a.length * 0.09
  return (
    <motion.div
      ref={rowRef}
      layout={reduced ? false : 'position'}
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, ease: EASE }}
      onPointerMove={onMove}
      className="group/row relative border-b border-line"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${open ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100'}`}
        style={{ background: 'radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), rgba(169,191,223,0.07), transparent 60%)' }}
      />
      {open && (
        <motion.span
          layoutId={reduced ? undefined : 'faq-bar'}
          aria-hidden="true"
          className="absolute top-0 bottom-0 -left-px w-[2px] bg-gradient-to-b from-transparent via-accent to-transparent shadow-[0_0_18px_rgba(169,191,223,0.6)]"
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        />
      )}
      <h3 className="relative">
        <button
          id={btnId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-4 py-4 pr-1 pl-3 text-left sm:gap-6 sm:py-5 sm:pl-5"
        >
          <span className={`w-6 shrink-0 font-mono text-[11px] tabular-nums transition-colors ${open ? 'text-accent' : 'text-faint'}`}>
            {String(index + 1).padStart(2, '0')}
          </span>
          <span
            className={`flex-1 font-display text-[17px] font-medium transition-[color,transform] duration-300 sm:text-[22px] ${open ? 'text-white' : 'text-fg/85 group-hover/row:translate-x-1 group-hover/row:text-white'}`}
          >
            <Highlight text={item.q} query={query} />
          </span>
          <motion.span
            aria-hidden="true"
            animate={{ rotate: open ? 135 : 0 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 20 }}
            className={`grid size-8 shrink-0 place-items-center rounded-full border transition-colors ${open ? 'border-accent/50 bg-accent/10 text-white' : 'border-line text-dim group-hover/row:border-line-strong group-hover/row:text-white'}`}
          >
            <Plus className="size-4" />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={btnId}
            key="panel"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0, filter: 'blur(8px)' }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1, filter: 'blur(0px)' }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0, filter: 'blur(6px)' }}
            transition={{ duration: reduced ? 0 : 0.55, ease: EASE }}
            className="relative overflow-hidden"
          >
            <div className="max-w-2xl pr-1 pb-6 pl-[2.75rem] sm:pb-7 sm:pl-[4.25rem]">
              {item.a.map((line, li) => (
                <motion.p
                  key={line}
                  initial={reduced ? false : { opacity: 0, y: 10, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.5, delay: lineDelay(li), ease: EASE }}
                  className="mt-2 text-[14.5px] leading-relaxed text-dim first:mt-0 sm:text-[15px]"
                >
                  <Highlight text={line} query={query} />
                </motion.p>
              ))}
              {item.snippet && <Snippet snippet={item.snippet} base={afterText} reduced={reduced} />}
              <Helpful vote={vote} onVote={onVote} reduced={reduced} delay={afterText + (item.snippet ? 0.6 : 0.2)} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export function Faq() {
  const reduced = useReduced()
  const [cat, setCat] = useState<Cat | 'all'>('all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(initialOpen)
  const [votes, setVotes] = useState<Record<string, 'up' | 'down'>>({})

  const q = query.trim().toLowerCase()
  const shown = FAQ.filter(
    (f) => (cat === 'all' || f.cat === cat) && (!q || f.q.toLowerCase().includes(q) || f.a.some((l) => l.toLowerCase().includes(q))),
  )
  const count = (id: Cat | 'all') => (id === 'all' ? FAQ.length : FAQ.filter((f) => f.cat === id).length)

  const toggle = (slug: string) => {
    const next = open === slug ? null : slug
    setOpen(next)
    try {
      history.replaceState(null, '', next ? `#faq-${next}` : '#faq')
    } catch {
      /* history can be unavailable in sandboxed frames */
    }
  }
  const resetFilters = () => {
    setQuery('')
    setCat('all')
  }

  return (
    <section id="faq" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="08"
          label="FAQ"
          title={
            <>
              Questions, <span className="text-dim">answered plainly.</span>
            </>
          }
          lede={
            <>
              Can’t find it here? Check the latest{' '}
              <a href={LINKS.releases} target="_blank" rel="noreferrer" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-white">
                release notes
              </a>
              .
            </>
          }
        />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <div className="mb-5 flex items-baseline gap-3">
                <span className="font-display text-[44px] leading-none font-semibold text-white tabular-nums sm:text-[56px]">
                  <CountTo to={FAQ.length} reduced={reduced} />
                </span>
                <span className="font-mono text-[11px] tracking-[0.12em] text-faint uppercase">questions people ask first</span>
              </div>
              <label className="group/search relative mb-4 flex items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 transition-colors focus-within:border-accent/50 focus-within:bg-white/[0.04]">
                <Search className="size-4 shrink-0 text-faint transition-colors group-focus-within/search:text-accent" aria-hidden="true" />
                <span className="sr-only">Search questions</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search: try “worktree” or “phone”"
                  className="w-full min-w-0 bg-transparent text-[14px] text-white outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="cursor-pointer text-faint hover:text-white">
                    <X className="size-3.5" />
                  </button>
                )}
              </label>
              <div aria-label="FAQ categories" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
                {CATS.map((c) => {
                  const active = cat === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCat(c.id)}
                      className={`relative flex shrink-0 cursor-pointer items-center justify-between gap-4 rounded-full px-3.5 py-2 text-left text-[13.5px] transition-colors lg:rounded-lg ${active ? 'text-black' : 'text-dim hover:bg-white/[0.03] hover:text-white'}`}
                    >
                      {active && (
                        <motion.span
                          layoutId={reduced ? undefined : 'faq-cat'}
                          className="absolute inset-0 rounded-full bg-white lg:rounded-lg"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="relative whitespace-nowrap">{c.label}</span>
                      <span className={`relative font-mono text-[10.5px] ${active ? 'text-black/60' : 'text-faint'}`}>{count(c.id)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="border-t border-line">
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((item) => (
                  <FaqRow
                    key={item.slug}
                    item={item}
                    index={FAQ.indexOf(item)}
                    open={open === item.slug}
                    query={query}
                    reduced={reduced}
                    vote={votes[item.slug]}
                    onToggle={() => toggle(item.slug)}
                    onVote={(v) => setVotes((s) => ({ ...s, [item.slug]: v }))}
                  />
                ))}
              </AnimatePresence>
              {shown.length === 0 && (
                <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="py-10 text-center font-mono text-[12px] text-faint">
                  No questions match “{query}”.{' '}
                  <button type="button" onClick={resetFilters} className="cursor-pointer text-accent-hi underline underline-offset-4">
                    Show all
                  </button>
                </motion.p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
