import { ChatOrTerminal } from './ChatOrTerminal'
import { Reveal, SectionHead } from './ui'
import { TryVshu } from './try-vshu/TryVshu'

export function Workspace() {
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

        <Reveal>
          <TryVshu />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[11px] text-faint">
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
              Chat view renders tool calls, flow diagrams and code blocks. Terminal view is the agent's own TUI in a real
              PTY. Pick a default for all agents, override it for one, or flip a single tab.
            </p>
            <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line font-mono text-[12px] sm:mt-8 sm:grid-cols-2">
              {[
                ['Chat', 'rich messages, visuals, images'],
                ['Terminal', "each agent's own CLI"],
                ['Accounts', 'hot-swap Claude & Codex logins'],
                ['Usage', 'per-provider meters in the status bar'],
              ].map(([k, v]) => (
                <div key={k} className="bg-black p-4">
                  <dt className="text-white">{k}</dt>
                  <dd className="mt-1 text-faint">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal className="lg:col-span-7" delay={0.1}>
            <ChatOrTerminal />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
