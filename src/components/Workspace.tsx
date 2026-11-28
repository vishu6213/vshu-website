import { useSpecular } from '../lib/motion'
import { Reveal, SectionHead } from './ui'
import { WorkspaceDemo } from './workspace-demo/WorkspaceDemo'

export function Workspace() {
  const settings = useSpecular<HTMLDivElement>()
  return (
    <section id="workspace" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="01"
          label="The workspace"
          title={
            <>
              Everything an agent is doing, <span className="text-dim">one glance away.</span>
            </>
          }
          lede="No more ten terminal windows and a sticky note of which branch is which. Each worktree has its own tabs, its own agent and its own status, and the sidebar tells you which one needs you."
        />

        <WorkspaceDemo />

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
            <div ref={settings} className="glass p-1.5 sm:p-2">
              <img
                src="/screens/agents-settings.webp"
                alt="Vshu Settings, Agents page: choose whether agents open as Chat or Terminal."
                width={1484}
                height={937}
                loading="lazy"
                className="block h-auto w-full rounded-[11px]"
              />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
