import { useRef, useState } from 'react'
import { useInView, useLoop, useReduced } from '../lib/motion'
import { AgentGlyph, Reveal, SectionHead, StatusChip, type Status } from './ui'

const ROWS = [
  { branch: 'feat/checkout-vat', agent: 'Claude Code', host: 'local' },
  { branch: 'fix/pty-resize', agent: 'Codex', host: 'local' },
  { branch: 'chore/vite-8', agent: 'OpenCode', host: 'ssh · gpu-box' },
  { branch: 'test/login-e2e', agent: 'Antigravity', host: 'wsl · ubuntu' },
]

const HOSTS = [
  ['Local', 'Your Windows machine. The default.'],
  ['WSL', 'Worktrees and terminals inside a WSL2 distro.'],
  ['SSH', 'A dev box or GPU host you already have, worked on as if it were local.'],
  ['Remote Vshu server', 'One always-on machine keeps the worktrees and agents; your laptop connects over Tailscale or LAN.', 'beta'],
  ['Phone', 'Status, scrollback, terminal input and approvals from the mobile companion.', 'beta'],
]

function Phone() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReduced()
  const [status, setStatus] = useState<Status[]>(['running', 'needs-you', 'running', 'done'])
  const [sheet, setSheet] = useState(false)
  const [tap, setTap] = useState(0)

  useLoop(inView, !reduced, async ({ sleep }) => {
    setStatus(['running', 'running', 'running', 'done'])
    setSheet(false)
    await sleep(1400)
    setStatus(['running', 'needs-you', 'running', 'done'])
    await sleep(900)
    setSheet(true)
    await sleep(1900)
    setTap((t) => t + 1)
    await sleep(350)
    setSheet(false)
    setStatus(['running', 'running', 'running', 'done'])
    await sleep(1600)
    setStatus(['done', 'running', 'running', 'done'])
    await sleep(1500)
    setStatus(['done', 'done', 'running', 'done'])
    await sleep(2600)
  })

  return (
    <div ref={ref} className="relative mx-auto w-[256px] sm:w-[272px]">
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(169,191,223,0.12),transparent)]" aria-hidden="true" />
      <div className="relative rounded-[46px] border border-line-strong bg-[linear-gradient(160deg,#2a2d33,#0b0c0e_40%,#1b1d21)] p-[7px] shadow-[0_50px_100px_-40px_rgba(0,0,0,1)]">
        <div className="relative h-[540px] overflow-hidden rounded-[40px] bg-black">
          <div className="absolute top-2.5 left-1/2 h-6 w-24 -translate-x-1/2 rounded-full bg-[#0b0c0e]" />
          <div className="flex items-center justify-between px-7 pt-3.5 font-mono text-[11px] text-white">
            <span>9:41</span>
            <span className="text-faint">5G</span>
          </div>

          <div className="px-5 pt-8">
            <div className="flex items-center gap-2">
              <img src="/assets/vshu-mark.webp" alt="" className="size-6 rounded-md" width={24} height={24} />
              <span className="font-display text-[22px] font-semibold text-white">Worktrees</span>
            </div>
            <p className="mt-1 font-mono text-[10.5px] text-faint">3 hosts · paired</p>

            <ul className="mt-5 grid gap-2">
              {ROWS.map((r, i) => (
                <li key={r.branch} className="rounded-2xl border border-line bg-white/[0.03] px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <AgentGlyph agent={r.agent} className="size-4" />
                    <span className="truncate text-[12.5px] font-medium text-white">{r.branch}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-faint">{r.host}</span>
                    <StatusChip status={status[i]} />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div
            className={`absolute inset-x-2 bottom-2 rounded-[32px] border border-line-strong bg-[#111215] p-5 transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
              sheet ? 'translate-y-0' : 'translate-y-[110%]'
            }`}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-white/20" />
            <div className="flex items-center gap-2 text-[12px] text-dim">
              <AgentGlyph agent="Codex" className="size-4" />
              codex wants to run
            </div>
            <div className="mt-2.5 rounded-xl bg-black px-3 py-2.5 font-mono text-[11px] text-white">
              git push origin fix/pty-resize
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <span className="grid h-10 place-items-center rounded-full border border-line text-[13px] text-dim">Deny</span>
              <span className="relative grid h-10 place-items-center rounded-full bg-white text-[13px] font-medium text-black">
                Approve
                {tap > 0 && (
                  <span key={tap} className="absolute size-10 animate-ping rounded-full bg-black/20 [animation-iteration-count:1]" />
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function Remote() {
  return (
    <section id="remote" className="relative overflow-x-clip py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="06"
          label="Remote & mobile"
          title={
            <>
              Walk away. <span className="text-dim">The agents keep going.</span>
            </>
          }
          lede="Put worktrees on this machine, in WSL, on an SSH host or on an always-on Vshu server. Pair your phone to see every agent at once and answer the one that's waiting on you."
        />

        <div className="grid grid-cols-1 items-center gap-10 sm:gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Phone />
          </div>
          <Reveal className="lg:col-span-7">
            <h3 className="mb-4 font-mono text-[11px] tracking-[0.12em] text-faint uppercase">Where a worktree can live</h3>
            <ul className="border-t border-line">
              {HOSTS.map(([name, desc, tag]) => (
                <li key={name} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[15.5rem_1fr] sm:gap-6">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-[19px] font-medium text-white">
                    {name}
                    {tag && (
                      <span className="rounded-full border border-line px-1.5 py-0.5 font-mono text-[9.5px] tracking-wide text-faint uppercase">
                        {tag}
                      </span>
                    )}
                  </span>
                  <span className="text-[14.5px] leading-relaxed text-dim">{desc}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
