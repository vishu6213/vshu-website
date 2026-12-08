import { Plus } from 'lucide-react'
import { LINKS, useLatestInstallerUrl } from '../lib/links'
import { DownloadButton, Reveal, SectionHead } from './ui'

const YEAR = new Date().getFullYear()

const FAQ = [
  {
    q: 'What is Vshu, exactly?',
    a: "A fast desktop ADE (Agentic Development Environment) built for running multiple AI coding agents in parallel. Every task gets its own isolated Git worktree with its own Native Chat or live terminal, built-in browser, and unified diff viewer — so agents work side by side without ever overwriting each other's files.",
  },
  {
    q: 'Do I need another AI subscription?',
    a: 'No. Vshu connects to the agent CLIs you already use (Claude Code, Codex, OpenCode, Antigravity, Gemini CLI, and 35+ more) under your own accounts. Vshu adds zero model markup and includes a 1-click CLI installer for supported agents.',
  },
  {
    q: 'How does Vshu automate Chrome and web apps?',
    a: 'Vshu ships with both an embedded localhost browser and a live-cursor Chrome Extension. Once connected, any agent — including Claude, OpenCode, and Antigravity — can navigate, inspect elements, click, and test your live logged-in Chrome tabs right away.',
  },
  {
    q: 'Is a worktree a sandbox?',
    a: 'A Git worktree isolates files and branches on disk so parallel agents never collide, though processes still run on your machine. You can choose Automatic or Manual approval under Settings → Agents → Agent Permissions anytime.',
  },
  {
    q: 'What happens to my repository?',
    a: 'Worktrees are standard Git checkouts on disk — you can open or commit from them normally. Add a vshu.yaml in your repo root to automatically copy .env files or install dependencies whenever a new worktree spins up.',
  },
  {
    q: 'Chat view or terminal view?',
    a: "Both, and you can split them side by side. Native Chat renders structured tool calls, diffs, and diagrams with @ file mentions and / commands, while Terminal view runs the agent's full interactive PTY.",
  },
  {
    q: 'How do installation and updates work on Windows?',
    a: 'Download the Windows installer to get started in seconds. Vshu checks for new releases in the background and keeps itself up to date automatically.',
  },
  {
    q: 'Can I monitor and control agents from my phone?',
    a: 'Yes, with Vshu Mobile (Android APK). Scan the QR code in Settings → Mobile over LAN or Tailscale to watch live agent output, review diffs, and approve or reply from your phone.',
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
              Want to see what changed? Check the latest{' '}
              <a href={LINKS.releases} target="_blank" rel="noreferrer" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-white">
                release notes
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
            Built for Windows 10 &amp; 11. Your existing agent subscriptions, one unified workspace.
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center">
            <DownloadButton size="lg" className="w-full sm:w-auto" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Footer() {
  const downloadUrl = useLatestInstallerUrl()
  const cols = [
    {
      title: 'Product',
      links: [
        ['Download', downloadUrl],
        ['Release notes', LINKS.releases],
        ['Workspace', '#workspace'],
        ['Browser', '#browser'],
        ['CLI', '#cli'],
      ],
    },
    {
      title: 'Explore',
      links: [
        ['Worktrees', '#worktrees'],
        ['Bots', '#bots'],
        ['Agents', '#agents'],
        ['FAQ', '#faq'],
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
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">
            An ADE (Agentic Development Environment) for running many AI coding agents in parallel.
          </p>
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
