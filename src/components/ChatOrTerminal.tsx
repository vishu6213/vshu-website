import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useInView, useReduced } from '../lib/motion'

/**
 * One window that flips between the two ways an agent tab can look: the rich Chat view and the agent's
 * own Terminal UI. It flips by itself every few seconds while on screen; clicking the toggle picks one
 * and the timer restarts from there. Each view is a few short lines that stagger in.
 */

type View = 'chat' | 'terminal'
const VIEWS: View[] = ['chat', 'terminal']
const FLIP_MS = 4200
const ease = [0.16, 1, 0.3, 1] as const

export function ChatOrTerminal() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [view, setView] = useState<View>('chat')
  const [tick, setTick] = useState(0) // bumps on a manual pick so the auto timer starts over

  useEffect(() => {
    if (!inView || reduced) return
    const id = window.setInterval(() => setView((v) => (v === 'chat' ? 'terminal' : 'chat')), FLIP_MS)
    return () => window.clearInterval(id)
  }, [inView, reduced, tick])

  const pick = (v: View) => {
    setView(v)
    setTick((t) => t + 1)
  }

  return (
    <div ref={ref} className="overflow-hidden rounded-[20px] border border-line bg-[#0a0b0d] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </span>
        <span className="truncate font-mono text-[12px] text-faint">acme-web · fix/login-redirect</span>
        <div role="tablist" aria-label="Tab view" className="ml-auto flex rounded-full border border-line bg-black p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => pick(v)}
              className={`relative cursor-pointer rounded-full px-3 py-1 font-mono text-[12px] capitalize transition-colors duration-300 ${view === v ? 'text-black' : 'text-faint hover:text-dim'}`}
            >
              {view === v ? (
                <motion.span
                  layoutId="cot-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-white"
                />
              ) : null}
              <span className="relative">{v}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[230px] px-5 py-5 sm:h-[220px]">
        <AnimatePresence mode="wait" initial={false}>
          {view === 'chat' ? (
            <motion.div
              key="chat"
              initial={reduced ? false : { opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: 24 }}
              transition={{ duration: 0.45, ease }}
              className="space-y-3 text-[14px]"
            >
              <Line i={0} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/[0.08] px-3.5 py-2 text-white">
                Login sends people back to /home. Fix the redirect.
              </Line>
              <Line i={1} className="flex items-center gap-2 font-mono text-[12px] text-faint">
                <span className="size-1.5 rounded-full bg-accent" />
                Read src/auth/login.ts · 48 lines
              </Line>
              <Line i={2} className="rounded-xl border border-line bg-black px-3 py-2 font-mono text-[12px]">
                <span className="text-bad">- redirect('/home')</span>
                <br />
                <span className="text-emerald-400">+ redirect(next ?? '/home')</span>
              </Line>
              <Line i={3} className="text-dim">
                Done. It now returns you to the page you came from.
              </Line>
            </motion.div>
          ) : (
            <motion.div
              key="terminal"
              initial={reduced ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -24 }}
              transition={{ duration: 0.45, ease }}
              className="space-y-2 font-mono text-[12.5px] leading-relaxed"
            >
              <Line i={0} className="rounded-lg border border-[#d97757]/40 px-3 py-2 text-dim">
                <span className="text-[#d97757]">✻</span> Welcome to <span className="text-white">Claude Code</span>
                <span className="block text-faint">cwd: C:\Users\you\acme-web</span>
              </Line>
              <Line i={1} className="text-faint">
                &gt; <span className="text-white">Fix the login redirect.</span>
              </Line>
              <Line i={2} className="text-white">
                <span className="text-accent">●</span> Update(src/auth/login.ts) <span className="text-faint">+1 −1</span>
              </Line>
              <Line i={3} className="flex items-center gap-1 text-faint">
                <span className="text-[#d97757]">✻</span> Running tests…
                <span className="ml-1 inline-block h-[1.05em] w-[0.5em] animate-pulse bg-white/70" />
              </Line>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* thin bar that fills until the next flip */}
      <div className="h-px bg-line">
        {inView && !reduced ? (
          <motion.div
            key={`${view}-${tick}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: FLIP_MS / 1000, ease: 'linear' }}
            className="h-px origin-left bg-white/40"
          />
        ) : null}
      </div>
    </div>
  )
}

function Line({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 + i * 0.22, ease }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
