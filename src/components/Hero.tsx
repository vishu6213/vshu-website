import { motion } from 'framer-motion'
import { useReduced } from '../lib/motion'
import { AgentLanes } from './AgentLanes'
import { OrbitMark } from './OrbitMark'
import { DownloadButton, GithubButton } from './ui'

const ease = [0.2, 0.7, 0.2, 1] as const

export function Hero() {
  const reduced = useReduced()
  const rise = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 26 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, delay, ease },
        }

  return (
    <section id="top" className="relative pt-20 pb-20 sm:pt-28 lg:pt-32">
      {/* faint horizon light behind the mark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[760px] bg-[radial-gradient(60%_55%_at_72%_30%,rgba(169,191,223,0.10),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-8">
            <motion.p
              {...rise(0)}
              className="mb-7 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.12em] text-faint uppercase"
            >
              <span className="inline-flex items-center gap-2 text-accent-hi">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />
                Desktop IDE for coding agents
              </span>
              <span className="hidden sm:inline">/</span>
              <span>Windows · open source · MIT</span>
            </motion.p>

            <h1 className="font-display text-[clamp(2.5rem,6.1vw,5.5rem)] leading-[0.93] lg:whitespace-nowrap font-semibold text-white">
              <motion.span {...rise(0.08)} className="block">
                Parallel agents,
              </motion.span>
              <motion.span {...rise(0.16)} className="block">
                separate worktrees,
              </motion.span>
              <motion.span {...rise(0.24)} className="chrome block pb-[0.08em]">
                one window.
              </motion.span>
            </h1>

            <motion.p {...rise(0.34)} className="mt-7 max-w-[34rem] text-[16.5px] leading-relaxed text-dim sm:text-lg">
              Vshu runs Claude Code, Codex, OpenCode and 35+ other CLI agents side by side. Every task gets a real git
              worktree, its own terminal, a browser the agent can drive, and a diff you review before anything merges.
            </motion.p>

            <motion.div {...rise(0.42)} className="mt-9 flex flex-wrap items-center gap-3">
              <DownloadButton size="lg" />
              <GithubButton size="lg" />
            </motion.div>

            <motion.p {...rise(0.5)} className="mt-5 font-mono text-[11.5px] text-faint">
              Free. Bring the agent subscriptions you already have — Vshu adds no model markup.
            </motion.p>
          </div>

          <motion.div
            className="order-first mx-auto -my-10 w-full sm:-my-4 max-w-[240px] sm:max-w-[340px] lg:order-none lg:col-span-4 lg:my-0 lg:max-w-[420px]"
            initial={reduced ? undefined : { opacity: 0, scale: 0.94 }}
            animate={reduced ? undefined : { opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, delay: 0.2, ease }}
          >
            <OrbitMark />
          </motion.div>
        </div>

        <motion.div
          className="mt-14 lg:mt-10"
          initial={reduced ? undefined : { opacity: 0, y: 40 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.55, ease }}
        >
          <AgentLanes />
          <p className="mt-3 text-right font-mono text-[11px] text-faint">
            Simulated session. Each lane is a separate worktree on its own branch.
          </p>
        </motion.div>
      </div>
    </section>
  )
}
