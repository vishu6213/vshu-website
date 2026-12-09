import { motion } from 'framer-motion'
import { useReduced } from '../lib/motion'
import { AgentLanes } from './AgentLanes'
import { DownloadButton } from './ui'

const ease = [0.2, 0.7, 0.2, 1] as const
const LINES = ['Parallel agents,', 'separate worktrees,', 'one window.']

export function Hero() {
  const reduced = useReduced()
  const rise = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 26 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '0px 0px -10% 0px' },
          transition: { duration: 0.9, delay, ease },
        }

  return (
    <section id="overview" className="relative z-10 -mt-[45svh] scroll-mt-0 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16">
      {/* faint horizon light behind the mark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[760px] [mask-image:linear-gradient(to_bottom,transparent,#000_35%)] bg-[radial-gradient(60%_55%_at_30%_35%,rgba(169,191,223,0.10),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
        <div>
          <div>
            <motion.p
              {...rise(0)}
              className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.12em] text-faint uppercase sm:mb-7"
            >
              <span className="inline-flex items-center gap-2 text-accent-hi">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />
                Agentic Development Environment (ADE)
              </span>
              <span className="hidden sm:inline">/</span>
              <span>Windows 10 &amp; 11 · Parallel AI</span>
            </motion.p>

            <h1 className="font-display text-[clamp(2.15rem,8.4vw,2.75rem)] leading-[0.95] font-semibold text-white sm:text-[clamp(2.5rem,6.1vw,5.5rem)] sm:leading-[0.93] lg:whitespace-nowrap">
              {LINES.map((line, li) => (
                <span key={line} className={`block ${li === 2 ? 'pb-[0.08em]' : ''}`}>
                  {line.split(' ').map((word, wi) => (
                    <motion.span
                      key={word + wi}
                      className={`inline-block ${li === 2 ? 'chrome' : ''}`}
                      initial={reduced ? undefined : { opacity: 0, y: '0.45em', filter: 'blur(14px)' }}
                      whileInView={reduced ? undefined : { opacity: 1, y: 0, filter: 'blur(0px)' }}
                      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
                      transition={{ duration: 1, delay: 0.06 + li * 0.12 + wi * 0.07, ease }}
                    >
                      {word}
                      {wi < line.split(' ').length - 1 ? ' ' : ''}
                    </motion.span>
                  ))}
                </span>
              ))}
            </h1>

            <motion.p {...rise(0.34)} className="mt-5 max-w-[34rem] text-[15.5px] leading-relaxed text-dim sm:mt-7 sm:text-lg">
              Vshu runs Claude Code, Codex, OpenCode and 35+ other CLI agents side by side. Every task gets a real git
              worktree, its own terminal, a browser the agent can drive, and a diff you review before anything merges.
            </motion.p>

            <motion.div {...rise(0.42)} className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center">
              <DownloadButton size="lg" className="w-full sm:w-auto" />
            </motion.div>

            <motion.p {...rise(0.5)} className="mt-4 font-mono text-[11.5px] text-faint sm:mt-5">
              Use your existing Claude, Codex, OpenCode, and Gemini accounts — zero model markup.
            </motion.p>

            <motion.div
              {...rise(0.58)}
              className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7"
            >
              {[
                { label: 'Parallel Git Worktrees', href: '#worktrees', dot: 'bg-emerald-400' },
                { label: 'Live Chrome Automation', href: '#features', dot: 'bg-sky-400' },
                { label: 'Multi-Agent Orchestration', href: '#features', dot: 'bg-violet-400' },
              ].map((pill) => (
                <motion.a
                  key={pill.label}
                  href={pill.href}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3.5 py-1.5 font-mono text-[11px] text-dim shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-white/25 hover:bg-white/[0.06] hover:text-white"
                >
                  <span className={`size-1.5 rounded-full ${pill.dot}`} />
                  {pill.label}
                </motion.a>
              ))}
            </motion.div>
          </div>

        </div>

        <motion.div
          className="mt-12 sm:mt-14 lg:mt-10"
          initial={reduced ? undefined : { opacity: 0, y: 40 }}
          whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 1, delay: 0.2, ease }}
        >
          <AgentLanes />
          <p className="mt-3 text-left font-mono text-[11px] text-faint sm:text-right">
            Simulated session. Each lane is a separate worktree on its own branch.
          </p>
        </motion.div>
      </div>
    </section>
  )
}
