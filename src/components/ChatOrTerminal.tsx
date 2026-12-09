import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'

type View = 'chat' | 'terminal'
const EASE = [0.16, 1, 0.3, 1] as const

const FLOW = ['Browser', '/login', 'Session', 'App']
const CODE = [
  "export async function login(req: Request) {",
  "  const user = await verify(req.body)",
  "  const session = await sessions.create(user.id)",
  "  return redirect('/app', { cookie: session.cookie })",
  "}",
]
const CHAT_STEPS = 4 + FLOW.length + CODE.length // message, diagram nodes, code lines, footer

type TLine = { k: 'tool' | 'out' | 'add' | 'del' | 'say' | 'user' | 'dim'; t: string }
const TUI: TLine[] = [
  { k: 'tool', t: 'Read(src/auth/login.ts)' },
  { k: 'out', t: 'Read 48 lines' },
  { k: 'tool', t: 'Grep("sessions.create", src/)' },
  { k: 'out', t: 'Found 3 matches in 2 files' },
  { k: 'tool', t: 'Update(src/auth/login.ts)' },
  { k: 'out', t: 'Updated src/auth/login.ts with 2 additions and 1 removal' },
  { k: 'del', t: "-  return redirect('/app')" },
  { k: 'add', t: '+  const session = await sessions.create(user.id)' },
  { k: 'add', t: "+  return redirect('/app', { cookie: session.cookie })" },
  { k: 'tool', t: 'Bash(pnpm test auth)' },
  { k: 'out', t: '✓ 14 passed (1.2s)' },
  { k: 'say', t: 'Login now creates a session before redirecting. Tests pass.' },
]

const AGENTS = [
  { id: 'claude', name: 'Claude', color: '#d97757' },
  { id: 'codex', name: 'Codex', color: '#e8eaed' },
  { id: 'opencode', name: 'OpenCode', color: '#8ab4f8' },
] as const

const REPLIES: Record<string, string> = {
  test: '✓ 14 passed · 0 failed (1.1s)',
  diff: 'src/auth/login.ts  +2 −1',
  help: 'Try: test, diff, commit, or anything else',
  commit: '[agent/login-session 4f2a9c1] auth: create session before redirect',
}

export function ChatOrTerminal() {
  const box = useRef<HTMLDivElement>(null)
  const spec = useSpecular<HTMLDivElement>()
  const inView = useInView(box)
  const reduced = useReduced()
  const [view, setView] = useState<View>('chat')
  const [pinned, setPinned] = useState(false)
  const [chatStep, setChatStep] = useState(reduced ? CHAT_STEPS : 0)
  const [tuiStep, setTuiStep] = useState(reduced ? TUI.length : 0)
  const [thinking, setThinking] = useState(false)
  const [extra, setExtra] = useState<TLine[]>([])
  const [input, setInput] = useState('')
  const [defaults, setDefaults] = useState<Record<string, View>>({ claude: 'chat', codex: 'terminal', opencode: 'chat' })
  const pinnedRef = useRef(false)
  const viewRef = useRef<View>('chat')
  const scrollRef = useRef<HTMLDivElement>(null)

  const show = (v: View) => {
    viewRef.current = v
    setView(v)
  }

  useLoop(inView, !reduced, async ({ sleep }) => {
    if (viewRef.current === 'chat') {
      setChatStep(0)
      for (let i = 1; i <= CHAT_STEPS; i++) {
        await sleep(i <= 2 ? 550 : i <= 2 + FLOW.length ? 700 : 260)
        setChatStep(i)
      }
    } else {
      setTuiStep(0)
      setExtra([])
      for (let i = 1; i <= TUI.length; i++) {
        const isTool = TUI[i - 1].k === 'tool' || TUI[i - 1].k === 'say'
        if (isTool) {
          setThinking(true)
          await sleep(900)
          setThinking(false)
        } else await sleep(220)
        setTuiStep(i)
        scrollRef.current?.scrollTo({ top: 1e5, behavior: 'smooth' })
      }
    }
    await sleep(3200)
    if (!pinnedRef.current) show(viewRef.current === 'chat' ? 'terminal' : 'chat')
  })

  const pick = (v: View) => {
    pinnedRef.current = true
    setPinned(true)
    show(v)
  }

  const submit = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !input.trim()) return
    const q = input.trim()
    const reply = REPLIES[q.toLowerCase()] ?? `On it — searching acme-web for "${q.slice(0, 32)}"…`
    pinnedRef.current = true
    setPinned(true)
    setExtra((x) => [...x, { k: 'user', t: q }, { k: 'tool', t: `Task("${q.slice(0, 24)}")` }, { k: 'out', t: reply }])
    setInput('')
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 1e5, behavior: 'smooth' }))
  }

  const lines = [...TUI.slice(0, tuiStep), ...extra]
  const flowLit = Math.max(0, chatStep - 2)
  const codeShown = Math.max(0, chatStep - 2 - FLOW.length)

  return (
    <div ref={box}>
      <div ref={spec} className="glass overflow-hidden p-1.5 sm:p-2">
        <div className="overflow-hidden rounded-[11px] border border-line bg-[#07080a]">
          {/* title bar */}
          <div className="flex items-center gap-3 border-b border-line px-3 py-2">
            <div className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-white/10" />
              <span className="size-2.5 rounded-full bg-white/10" />
              <span className="size-2.5 rounded-full bg-white/10" />
            </div>
            <span className="truncate font-mono text-[11px] text-faint">acme-web · agent/login-session</span>
            <div role="tablist" className="ml-auto flex rounded-lg border border-line bg-black/60 p-0.5 font-mono text-[11px]">
              {(['chat', 'terminal'] as const).map((v) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => pick(v)}
                  className={`relative rounded-md px-3 py-1 capitalize transition-colors ${view === v ? 'text-white' : 'text-faint hover:text-dim'}`}
                >
                  {view === v && (
                    <motion.span layoutId="ct-pill" className="absolute inset-0 rounded-md bg-white/10" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />
                  )}
                  <span className="relative">{v}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[360px] sm:h-[400px]">
            <AnimatePresence mode="wait" initial={false}>
              {view === 'chat' ? (
                <motion.div
                  key="chat"
                  initial={{ opacity: 0, x: -16, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: 16, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="absolute inset-0 overflow-hidden p-4 sm:p-5"
                >
                  <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-white/[0.07] px-3.5 py-2 text-[13px] text-white">
                    How does login create a session?
                  </div>
                  {chatStep >= 1 && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex gap-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-[#d97757] font-mono text-[10px] font-bold text-black">C</span>
                      <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-dim">
                        <p>
                          The request flows through four hops
                          {chatStep < 2 && <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-blink bg-dim" />}
                          {chatStep >= 2 && <>. The session is minted right before the redirect:</>}
                        </p>
                        {chatStep >= 2 && (
                          <div className="mt-3 flex items-center rounded-xl border border-line bg-black/50 p-3">
                            {FLOW.map((n, i) => (
                              <div key={n} className="flex min-w-0 flex-1 items-center last:flex-none">
                                <motion.span
                                  animate={{
                                    borderColor: i < flowLit ? 'rgba(200,215,235,0.55)' : 'rgba(255,255,255,0.08)',
                                    color: i < flowLit ? '#fff' : 'rgba(255,255,255,0.35)',
                                    boxShadow: i === flowLit - 1 ? '0 0 18px rgba(180,200,230,0.35)' : '0 0 0 rgba(0,0,0,0)',
                                  }}
                                  className="shrink-0 rounded-md border px-2 py-1 font-mono text-[10.5px] sm:text-[11px]"
                                >
                                  {n}
                                </motion.span>
                                {i < FLOW.length - 1 && (
                                  <span className="relative mx-1 h-px flex-1 bg-white/10">
                                    <motion.span
                                      className="absolute inset-y-0 left-0 bg-white/50"
                                      animate={{ width: i < flowLit - 1 ? '100%' : '0%' }}
                                      transition={{ duration: 0.5 }}
                                    />
                                    {i === flowLit - 1 && !reduced && (
                                      <motion.span
                                        className="absolute -top-[3px] size-[7px] rounded-full bg-white shadow-[0_0_10px_#fff]"
                                        initial={{ left: '0%' }}
                                        animate={{ left: '100%' }}
                                        transition={{ duration: 0.7, ease: 'easeInOut' }}
                                      />
                                    )}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {codeShown > 0 && (
                          <pre className="mt-3 overflow-hidden rounded-xl border border-line bg-black/60 p-3 font-mono text-[10.5px] leading-[1.7] sm:text-[11px]">
                            <div className="mb-1 text-faint">src/auth/login.ts</div>
                            {CODE.slice(0, codeShown).map((l, i) => (
                              <motion.div key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={`truncate ${i === 2 ? 'text-accent-hi' : 'text-dim'}`}>
                                {l}
                              </motion.div>
                            ))}
                          </pre>
                        )}
                        {chatStep >= CHAT_STEPS && (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 flex gap-2 font-mono text-[10.5px] text-faint">
                            <span className="rounded border border-line px-1.5 py-0.5">Read ×2</span>
                            <span className="rounded border border-line px-1.5 py-0.5">Grep ×1</span>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="terminal"
                  initial={{ opacity: 0, x: 16, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -16, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="absolute inset-0 flex flex-col p-3 font-mono text-[11px] leading-[1.65] sm:p-4 sm:text-[12px]"
                >
                  <div className="rounded-lg border border-[#d97757]/50 px-3 py-1.5 text-dim">
                    <span className="text-[#d97757]">✻</span> Welcome to <span className="text-white">Claude Code</span>
                    <div className="truncate text-faint">cwd: C:\Users\you\acme-web</div>
                  </div>
                  <div ref={scrollRef} className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none]">
                    <div className="text-faint">&gt; How does login create a session? Fix the redirect.</div>
                    {lines.map((l, i) => (
                      <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="whitespace-pre-wrap break-all">
                        {l.k === 'tool' && (
                          <span className="text-white"><span className="text-accent">⏺</span> {l.t}</span>
                        )}
                        {l.k === 'out' && <span className="text-faint">  ⎿ {l.t}</span>}
                        {l.k === 'add' && <span className="block bg-emerald-500/10 pl-5 text-emerald-300/90">{l.t}</span>}
                        {l.k === 'del' && <span className="block bg-red-500/10 pl-5 text-red-300/80">{l.t}</span>}
                        {l.k === 'say' && <span className="text-dim"><span className="text-white">⏺</span> {l.t}</span>}
                        {l.k === 'user' && <span className="mt-1 block text-white">&gt; {l.t}</span>}
                      </motion.div>
                    ))}
                    {thinking && (
                      <div className="text-[#d97757]">
                        <motion.span className="inline-block" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}>✻</motion.span>{' '}
                        <span className="text-dim">Thinking… <span className="text-faint">(esc to interrupt)</span></span>
                      </div>
                    )}
                  </div>
                  <label className="mt-2 flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 focus-within:border-line-strong">
                    <span className="text-dim">&gt;</span>
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={submit}
                      placeholder="type: test, diff, commit…"
                      aria-label="Type a command for the demo terminal"
                      className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-faint"
                    />
                    {!input && <span className="h-3.5 w-1.5 animate-blink bg-white/70" />}
                  </label>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* per-agent defaults */}
      <div className="mt-3 rounded-xl border border-line bg-black/40 p-3 sm:p-4">
        <div className="flex items-center justify-between font-mono text-[11px] text-faint">
          <span>Settings · Agents · open as</span>
          <span>{pinned ? 'you picked' : 'auto-flipping'}</span>
        </div>
        <div className="mt-2.5 grid gap-2">
          {AGENTS.map((a) => (
            <div key={a.id} className="flex items-center gap-3">
              <span className="grid size-5 place-items-center rounded-md font-mono text-[10px] font-bold text-black" style={{ background: a.color }}>
                {a.name[0]}
              </span>
              <span className="text-[13px] text-white">{a.name}</span>
              <div className="ml-auto flex rounded-lg border border-line p-0.5 font-mono text-[10.5px]">
                {(['chat', 'terminal'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => {
                      setDefaults((d) => ({ ...d, [a.id]: v }))
                      if (a.id === 'claude') pick(v)
                    }}
                    className={`relative rounded-md px-2.5 py-0.5 capitalize transition-colors ${defaults[a.id] === v ? 'text-white' : 'text-faint hover:text-dim'}`}
                  >
                    {defaults[a.id] === v && (
                      <motion.span layoutId={`ct-def-${a.id}`} className="absolute inset-0 rounded-md bg-white/10" transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />
                    )}
                    <span className="relative">{v}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
