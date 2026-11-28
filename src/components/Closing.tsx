import { Plus } from 'lucide-react'
import { LINKS } from '../lib/links'
import { DownloadButton, GithubButton, Reveal, SectionHead } from './ui'

const YEAR = new Date().getFullYear()

const FAQ = [
  {
    q: 'What is Vshu, exactly?',
    a: "A desktop IDE built around running several coding agents at the same time. Each task gets its own git worktree with its own chat or terminal, browser and diff, so agents work in parallel without touching each other's files. It's an Electron + TypeScript app.",
  },
  {
    q: 'Do I need another AI subscription?',
    a: 'No. Vshu launches the agent CLIs you already have installed (Claude Code, Codex, OpenCode and the rest) under your own accounts. Vshu itself is free, MIT-licensed, and adds nothing on top of what your providers charge.',
  },
  {
    q: 'Is a worktree a sandbox?',
    a: "No, and it's worth being clear about. A worktree is an isolated checkout, not a security boundary: an agent can still reach whatever its process can. New launches pre-fill each agent's permission-bypass flag; choose Manual under Settings → Agents → Agent Permissions if you want to approve actions.",
  },
  {
    q: 'What happens to my repo?',
    a: 'Worktrees are ordinary git worktrees on disk. You can cd into one and use git as usual. A vshu.yaml in the repo root can run setup (copy .env files, install dependencies) every time a worktree is created.',
  },
  {
    q: 'Chat view or terminal view?',
    a: "Both. Chat view shows tool calls, diagrams and code blocks with @ file mentions and / commands. Terminal view is the agent's own TUI in a real PTY. Set a default, override it per agent, or switch a single tab.",
  },
  {
    q: 'Which platforms does it run on?',
    a: 'The installer is for Windows. It installs per-user, needs no admin rights, and adds Start menu and desktop shortcuts. Linux work runs through WSL, and SSH hosts or a remote Vshu server can do the heavy lifting elsewhere.',
  },
  {
    q: 'Why does Windows SmartScreen warn me?',
    a: 'Builds are not code-signed yet, so the first run may show "Windows protected your PC". Click More info, then Run anyway. After that Vshu updates itself from GitHub Releases, verifies the SHA-512 of every download, and does not show the prompt again.',
  },
  {
    q: 'Can I check on agents from my phone?',
    a: 'Yes, with the mobile companion (beta). Pair it with your desktop to see every worktree and its status, read recent scrollback, type into a terminal, and approve or deny what an agent wants to run.',
  },
]

export function Faq() {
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
              Something missing? Open an issue on{' '}
              <a href={LINKS.issues} target="_blank" rel="noreferrer" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-white">
                GitHub
              </a>
              .
            </>
          }
        />
        <div className="border-t border-line lg:ml-[calc(100%/12*4)]">
          {FAQ.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 text-left sm:gap-6 sm:py-5">
                <span className="font-display text-[17.5px] font-medium text-white sm:text-[22px]">{item.q}</span>
                <Plus className="size-4 shrink-0 text-dim transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-2xl pb-5 text-[14.5px] leading-relaxed text-dim sm:pb-6 sm:text-[15px]">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function FinalCta() {
  return (
    <section className="relative overflow-hidden pt-16 pb-14 sm:pt-36 sm:pb-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[520px] bg-[radial-gradient(50%_60%_at_50%_100%,rgba(169,191,223,0.13),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1240px] px-5 text-center sm:px-8">
        <Reveal>
          <img src="/assets/vshu-mark.webp" alt="" width={96} height={96} className="mx-auto mb-6 size-16 sm:mb-8 sm:size-24" />
          <h2 className="mx-auto max-w-4xl font-display text-[clamp(2.2rem,6.4vw,5.4rem)] leading-[0.95] font-semibold text-white sm:text-[clamp(2.4rem,6.4vw,5.4rem)]">
            Give every task <span className="chrome">its own agent.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-dim sm:mt-6 sm:text-[16px]">
            Free and open source. Per-user Windows installer, no admin rights. Updates itself from GitHub Releases.
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center">
            <DownloadButton size="lg" className="w-full sm:w-auto" />
            <GithubButton size="lg" label="Star on GitHub" className="w-full sm:w-auto" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Footer() {
  const cols = [
    {
      title: 'Product',
      links: [
        ['Download', LINKS.download],
        ['Release notes', LINKS.releases],
        ['Workspace', '#workspace'],
        ['Browser', '#browser'],
        ['CLI', '#cli'],
      ],
    },
    {
      title: 'Source',
      links: [
        ['GitHub', LINKS.github],
        ['Issues', LINKS.issues],
        ['MIT License', LINKS.license],
      ],
    },
  ]
  return (
    <footer className="relative border-t border-line">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-8 px-5 pt-12 pb-10 sm:gap-10 sm:px-8 sm:pt-14 lg:grid-cols-12">
        <div className="col-span-2 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <img src="/assets/vshu-mark.webp" alt="" className="size-8 rounded-lg" width={32} height={32} />
            <span className="font-display text-[19px] font-semibold text-white">vshu</span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">An IDE for running many AI coding agents in parallel.</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title} className="col-span-1 lg:col-span-3">
            <h3 className="font-mono text-[11px] tracking-[0.12em] text-faint uppercase">{c.title}</h3>
            <ul className="mt-4 grid gap-2.5">
              {c.links.map(([label, href]) => (
                <li key={label}>
                  <a
                    href={href}
                    {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                    className="text-sm text-dim transition-colors hover:text-white"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto max-w-[1240px] overflow-hidden px-5 sm:px-8" aria-hidden="true">
        <div className="chrome -mb-[0.22em] font-display text-[clamp(6rem,36vw,34.5rem)] leading-none font-semibold tracking-[-0.06em] opacity-90 select-none">
          vshu
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-6 font-mono text-[11px] text-faint sm:px-8">
          <span>© {YEAR} Vshu · MIT</span>
          <span>Agent names belong to their owners. Vshu is not affiliated with them.</span>
        </div>
      </div>
    </footer>
  )
}
