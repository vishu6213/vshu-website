import { motion } from 'framer-motion'
import { useReduced } from '../lib/motion'
import { ChatOrTerminal } from './ChatOrTerminal'
import { Reveal, SectionHead } from './ui'
import { TryVshu } from './try-vshu/TryVshu'

export function Workspace() {
  const reduced = useReduced()
  return (
    <section id="workspace" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="01"
          label="Try Vshu · live"
          title={
            <>
              Don&apos;t watch a demo. <span className="text-dim">Drive one.</span>
            </>
          }
          lede="This is the Vshu workspace, running right here. Send a prompt, switch agents, open the terminal, review the diff, spin up worktrees. Every tab, button and panel works."
        />

        <div className="[perspective:1800px]">
          <motion.div
            initial={reduced ? undefined : { opacity: 0, scale: 0.9, rotateX: 14, y: 60 }}
            whileInView={reduced ? undefined : { opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -18% 0px' }}
            transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: '50% 0%' }}
          >
            <TryVshu />
          </motion.div>
        </div>
        <Reveal>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[11px] text-faint">
            <span>click anywhere in the app to take over from the replay</span>
            <span>↵ send a prompt</span>
            <span><span className="text-dim">+</span> new tab · agents &amp; terminal</span>
            <span><span className="text-dim">V</span> / Ctrl , settings</span>
            <span>click <span className="text-dim">Used</span> for live quotas</span>
            <span className="text-faint/80">Simulated in your browser · nothing leaves this page</span>
          </div>
        </Reveal>

        <div className="mt-16 grid grid-cols-1 items-center gap-8 sm:mt-24 sm:gap-10 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:col-span-5">
            <h3 className="font-display text-[clamp(1.75rem,3.4vw,2.8rem)] leading-[1.02] font-semibold text-white sm:text-[clamp(1.8rem,3.4vw,2.8rem)]">
              Chat or raw terminal.
              <br />
              <span className="text-dim">Your call, per agent.</span>
            </h3>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-dim sm:mt-5">
              Chat shows tool calls, diffs and code blocks. Terminal is the agent's own CLI in a real PTY. Flip any tab
              whenever you like.
            </p>
          </Reveal>
          <Reveal className="lg:col-span-7" delay={0.1}>
            <ChatOrTerminal />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
