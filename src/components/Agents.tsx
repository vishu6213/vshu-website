import { useRef } from 'react'
import { useInView } from '../lib/motion'
import { Reveal, SectionHead } from './ui'

const LOGOS: Record<string, string> = {
  'Claude Code': '/assets/claude-logo.svg',
  'Droid (Factory)': '/assets/droid-logo.svg',
  MiniMax: '/assets/minimax.svg',
}

const TIERS = [
  {
    name: 'Deep integration',
    note: 'usage meters, account switching, hooks, chat view',
    agents: ['Claude Code', 'Codex', 'Antigravity', 'Cursor CLI', 'ZCode'],
  },
  {
    name: 'Hooks & live status',
    note: 'status in the sidebar, setup on first launch',
    agents: ['OpenCode', 'Droid (Factory)', 'MiniMax', 'Pi', 'OMP', 'Prime Agent', 'DeepSeek Harness', 'Command Code', 'Ante'],
  },
  {
    name: 'One-click setup',
    note: 'installed, launched and tracked in a PTY',
    agents: [
      'Claude Agent Teams',
      'GitHub Copilot CLI',
      'Grok',
      'Aider',
      'Goose',
      'Amp',
      'Kilocode',
      'Kiro',
      'Charm Crush',
      'Auggie',
      'Autohand',
      'Cline',
      'CodeBuddy',
      'Codebuff',
      'Freebuff',
      'Continue',
      'Devin',
      'Kimi',
      'Mistral Vibe',
      'Qwen Code',
      'Rovo Dev',
      'Hermes',
      'OpenClaw',
      'Trae',
    ],
  },
]

const ALL = TIERS.flatMap((t) => t.agents)

function Name({ name }: { name: string }) {
  const logo = LOGOS[name]
  return (
    <span className="inline-flex items-center gap-2.5">
      {logo && <img src={logo} alt="" className="size-[0.9em] shrink-0" aria-hidden="true" />}
      {name}
    </span>
  )
}

export function Agents() {
  const strip = useRef<HTMLDivElement>(null)
  const inView = useInView(strip)
  const row = ALL.slice(0, 20)

  return (
    <section id="agents" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="07"
          label="Agents"
          title={
            <>
              Bring the agent <span className="text-dim">you already pay for.</span>
            </>
          }
          lede="Vshu launches the CLI you have installed under your own account. No proxy, no model markup. These ship preconfigured, and anything else that runs in a terminal works too: set its command in Settings → Agents."
        />
      </div>

      <div
        ref={strip}
        className={`relative mb-12 overflow-hidden border-y border-line py-5 sm:mb-16 sm:py-6 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] ${
          inView ? '' : 'paused'
        }`}
        aria-hidden="true"
      >
        <div className="marquee flex w-max gap-10 font-display text-[clamp(1.5rem,3.4vw,2.6rem)] font-medium whitespace-nowrap text-white/85 sm:gap-12 sm:text-[clamp(1.6rem,3.4vw,2.6rem)]">
          {[...row, ...row].map((n, i) => (
            <span key={i} className="flex items-center gap-10 sm:gap-12">
              <Name name={n} />
              <span className="text-faint">/</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-6">
          {TIERS.map((tier, ti) => (
            <Reveal
              key={tier.name}
              delay={ti * 0.06}
              className={ti === 2 ? 'lg:col-span-6' : 'lg:col-span-3'}
            >
              <h3 className="flex items-baseline justify-between border-b border-line pb-3">
                <span className="text-[15px] font-medium text-white">{tier.name}</span>
                <span className="font-mono text-[11px] text-faint">{String(tier.agents.length).padStart(2, '0')}</span>
              </h3>
              <p className="mt-2 mb-4 font-mono text-[11px] leading-relaxed text-faint">{tier.note}</p>
              <ul className={`grid gap-x-4 sm:gap-x-6 ${ti === 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-1'}`}>
                {tier.agents.map((a) => (
                  <li
                    key={a}
                    className={`border-b border-line/60 py-2 transition-colors hover:text-white ${
                      ti === 0 ? 'font-display text-[17px] text-white sm:text-[19px]' : 'text-[13.5px] text-dim sm:text-[14px]'
                    }`}
                  >
                    <Name name={a} />
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
