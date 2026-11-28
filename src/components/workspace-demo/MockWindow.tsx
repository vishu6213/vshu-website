import { AgentGlyph } from '../ui'
import type { Demo, Line, Pane, Status, Tone } from './model'

export type Reg = (key: string) => (el: HTMLElement | null) => void

const DOT: Record<Status, string> = {
  idle: 'bg-white/25',
  running: 'bg-accent-hi animate-pulse-dot',
  needs: 'bg-warn animate-pulse-dot',
  done: 'bg-[#7fd1a4]',
}
const STATUS_LABEL: Record<Status, string> = { idle: 'idle', running: 'running', needs: 'needs you', done: 'done' }
const TONE: Record<Tone, string> = {
  plain: 'text-fg',
  dim: 'text-faint',
  ok: 'text-[#7fd1a4]',
  bad: 'text-warn',
  user: 'text-white',
  tool: 'text-accent',
  cmd: 'text-fg',
}
const pop = 'animate-[line-in_.22s_ease-out]'
const menu = 'rounded-xl border border-line-strong bg-[#0d1016]/95 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)]'

function Sidebar({ d, reg }: { d: Demo; reg: Reg }) {
  return (
    <div className="flex w-[232px] shrink-0 flex-col border-r border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center gap-2 px-1 pb-3">
        <img src="/assets/vshu-mark.webp" alt="" className="size-5" />
        <span className="text-[13px] font-medium text-white">vshu</span>
      </div>
      <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-1.5 text-[12px] text-faint">Search</div>
      <div className="mt-1.5 text-[12.5px] text-dim">
        <div className="px-2 py-1">Tasks</div>
        <div className="px-2 py-1">Automations</div>
      </div>
      <div className="mt-3 px-2 font-mono text-[10px] tracking-[0.18em] text-faint">BOTS</div>
      <div
        ref={reg('bot-ci')}
        className={`mt-1.5 rounded-lg border px-2.5 py-2 transition-[border-color,background-color,box-shadow] duration-300 ${
          d.botFiring ? 'border-accent/70 bg-accent/15 shadow-[0_0_24px_-4px_rgba(169,191,223,0.75)]' : 'border-white/[0.06] bg-white/[0.02]'
        }`}
      >
        <div className="flex items-center gap-2 text-[12px] text-white">
          <span className="grid size-4 place-items-center rounded bg-white/10 font-mono text-[9px]">B</span>
          CI Fixer
          <span className={`ml-auto size-1.5 rounded-full ${d.botFiring ? 'animate-pulse-dot bg-accent-hi' : 'bg-white/25'}`} />
        </div>
        <div className="mt-0.5 pl-6 text-[10.5px] text-faint">{d.botFiring ? 'CI failed on main → starting' : 'on CI failure'}</div>
      </div>
      <div className="mt-3 flex items-center px-2">
        <span className="font-mono text-[10px] tracking-[0.18em] text-faint">PROJECTS</span>
        <span ref={reg('new-wt')} className="ml-auto grid size-5 place-items-center rounded-md border border-white/10 bg-white/[0.04] text-[14px] text-white">
          +
        </span>
      </div>
      <div className="mt-1 px-2 text-[12.5px] text-white">acme-web</div>
      <div className="mt-1.5 space-y-1">
        {d.worktrees.map((w, i) => (
          <div
            key={w.branch}
            ref={reg(`wt-${w.branch}`)}
            className={`${pop} rounded-lg border px-2.5 py-1.5 transition-colors duration-200 ${
              d.active === i ? 'border-white/20 bg-white/[0.08]' : 'border-transparent'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`size-2 shrink-0 rounded-full ${DOT[w.status]}`} />
              <span className="truncate font-mono text-[11px] text-fg">{w.branch}</span>
              {w.bot && <span className="ml-auto rounded bg-accent/20 px-1 font-mono text-[9px] text-accent-hi">bot</span>}
            </div>
            {w.agent && (
              <div className="mt-0.5 flex items-center gap-1.5 pl-4 text-[10.5px] text-faint">
                <AgentGlyph agent={w.agent} className="size-3" />
                {w.agent} · <span className={w.status === 'needs' ? 'text-warn' : ''}>{STATUS_LABEL[w.status]}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <div className="space-y-1 font-mono text-[11px] leading-[1.45]">
      {lines.slice(-6).map((l) =>
        l.tone === 'user' ? (
          <div key={l.id} className={`${pop} ml-auto w-fit max-w-[90%] rounded-xl rounded-br-sm bg-white/[0.08] px-2.5 py-1 font-sans text-[11.5px] text-white`}>
            {l.text}
          </div>
        ) : (
          <div key={l.id} className={`${pop} truncate ${TONE[l.tone]}`}>
            {l.text}
          </div>
        ),
      )}
    </div>
  )
}

function Browser({ d, reg }: { d: Demo; reg: Reg }) {
  const field = 'h-6 rounded-md border border-black/15 bg-white px-2 text-[11px] leading-6 text-black'
  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] text-dim">
        localhost:5173/{d.browser.signedIn ? 'dashboard' : 'login'}
      </div>
      <div className="flex-1 rounded-lg bg-[#f4f4f5] p-3">
        {d.browser.signedIn ? (
          <div className={`${pop} text-[12px] text-black`}>
            <div className="font-medium">Welcome back, QA</div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {['Orders', 'Revenue', 'Tax'].map((k) => (
                <div key={k} className="rounded-md bg-white p-1.5 text-[10px] text-black/60 shadow-sm">
                  {k}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-[78%] space-y-1.5">
            <div className="text-[11.5px] font-medium text-black">Sign in</div>
            <div ref={reg('b-email')} className={field}>
              {d.browser.email}
            </div>
            <div ref={reg('b-pass')} className={field}>
              {d.browser.pass}
            </div>
            <div ref={reg('b-submit')} className="h-6 rounded-md bg-black text-center text-[11px] leading-6 text-white">
              Sign in
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PaneView({ pane, d, reg, big }: { pane: Pane; d: Demo; reg: Reg; big?: boolean }) {
  const wt = d.worktrees.find((w) => w.branch === pane.branch)
  const label = pane.kind === 'browser' ? 'Browser' : pane.kind === 'terminal' ? 'Terminal' : pane.kind === 'diff' ? 'Diff' : 'Chat'
  const showSplitTerm = pane.id === 'fix/pty-resize' && d.splitTerminal

  return (
    <div ref={reg(`pane-${pane.id}`)} className={`${pop} flex min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#07090d]/85`}>
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-white/[0.06] px-3 text-[11px]">
        <AgentGlyph agent={pane.agent} className="size-3.5" />
        <span className="text-white">{label}</span>
        <span className="truncate font-mono text-[10px] text-faint">{pane.branch}</span>
        {pane.id === 'fix/pty-resize' && (
          <span
            ref={reg('split-term')}
            className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[9.5px] ${
              d.splitTerminal ? 'bg-accent/20 text-accent-hi' : 'bg-white/[0.06] text-dim'
            }`}
          >
            ⊞ split pty
          </span>
        )}
        {wt && <span className={`${pane.id === 'fix/pty-resize' ? '' : 'ml-auto'} size-1.5 shrink-0 rounded-full ${DOT[wt.status]}`} />}
      </div>
      <div className={`relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden ${big ? 'p-5' : 'p-3'}`}>
        {pane.kind === 'browser' ? (
          <Browser d={d} reg={reg} />
        ) : pane.kind === 'diff' ? (
          <div className="font-mono text-[12px] leading-6 whitespace-pre">
            <div className="mb-1 text-faint">src/cart/vat.ts</div>
            <div className="text-dim">  export function withVat(total: number, discount = 0) {'{'}</div>
            <div className="bg-bad/10 text-bad">-   return total * 1.19 - discount</div>
            <div ref={reg('diff-line')} className="bg-[#7fd1a4]/10 text-[#7fd1a4]">
              +   const net = Math.max(total - discount, 0)
            </div>
            <div className="bg-[#7fd1a4]/10 text-[#7fd1a4]">+   return round2(net * 1.19)</div>
            {d.diffNote && (
              <div className={`${pop} my-1 rounded border border-accent/40 bg-accent/15 px-2.5 py-0.5 font-sans text-[11px] text-accent-hi`}>
                💬 Note pinned: {d.diffNote}
              </div>
            )}
            <div className="text-dim">  {'}'}</div>
            <div className="mt-4 flex gap-2 font-sans">
              <span
                ref={reg('merge')}
                className={`rounded-lg px-3 py-1 text-[12px] font-medium ${
                  d.merged ? 'bg-[#7fd1a4]/20 text-[#7fd1a4]' : 'bg-[linear-gradient(180deg,#fff,#cfd6e0)] text-black'
                }`}
              >
                {d.merged ? '✓ Merged into main' : 'Merge'}
              </span>
              <span className="rounded-lg border border-white/10 px-3 py-1 text-[12px] text-dim">Comment</span>
            </div>
          </div>
        ) : showSplitTerm ? (
          <div className="grid h-full grid-cols-2 gap-2 divide-x divide-white/[0.08]">
            <div className="min-w-0 pr-1">
              <Lines lines={pane.lines} />
            </div>
            <div className={`${pop} min-w-0 pl-2 font-mono text-[10.5px] leading-[1.45]`}>
              <div className="text-dim">$ vitest --watch pty</div>
              <div className="text-[#7fd1a4]">✓ 14/14 pty locks</div>
              <div className="text-faint">watching 3 files...</div>
            </div>
          </div>
        ) : (
          <>
            <Lines lines={pane.lines} />
            {pane.kind === 'chat' && !d.split && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/12 bg-black/50 px-2.5 py-1.5 text-[11px]">
                <span ref={reg('composer')} className="flex-1 truncate text-fg">
                  {d.composerText || <span className="text-faint">Ask Claude, @ files, / commands...</span>}
                </span>
                <span ref={reg('chat-send')} className="grid size-5 shrink-0 place-items-center rounded bg-white text-[10px] font-bold text-black">
                  ↑
                </span>
              </div>
            )}
            {pane.kind === 'chat' && d.worktrees.find((w) => w.branch === pane.branch)?.status === 'done' && (
              <span ref={reg('review')} className={`${pop} mt-2 inline-block w-fit rounded-md border border-white/20 bg-white/[0.08] px-2.5 py-0.5 text-[11px] text-white`}>
                ± Review diff
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Center({ d, reg }: { d: Demo; reg: Reg }) {
  const focus = d.panes.find((p) => p.kind === 'diff') ?? d.panes[0]
  return (
    <div className="relative flex min-w-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-white/[0.06] px-2 text-[12px]">
        {d.panes.length === 0 ? (
          <span className="rounded-lg bg-white/[0.08] px-3 py-1.5 text-white">New tab</span>
        ) : (
          d.panes
            .filter((p) => (d.split ? p.kind !== 'diff' : p === focus))
            .map((p) => (
              <span key={p.id} className={`${pop} flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${p === focus || d.split ? 'bg-white/[0.07] text-white' : 'text-faint'}`}>
                <AgentGlyph agent={p.agent} className="size-3" />
                {p.kind === 'browser' ? 'Browser' : p.agent}
              </span>
            ))
        )}
        <span
          ref={reg('split')}
          className={`ml-auto rounded-lg border px-2 py-1 font-mono text-[11px] transition ${
            d.split ? 'border-accent/40 bg-accent/15 text-accent-hi' : 'border-white/10 text-dim'
          }`}
        >
          ⊞ split
        </span>
        <span className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-dim">▷ Command</span>
      </div>
      <div className="relative min-h-0 flex-1 p-2.5">
        {d.panes.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <img src="/assets/vshu-mark.webp" alt="" className="mx-auto size-10 opacity-80" />
              <div className="mt-3 text-[13px] text-white">One window. As many agents as you want.</div>
              <div className="mt-1 text-[11.5px] text-faint">+ New worktree to start</div>
            </div>
          </div>
        ) : d.split ? (
          <div className="grid h-full grid-cols-2 grid-rows-2 gap-2">
            {d.panes
              .filter((p) => p.kind !== 'diff')
              .map((p) => (
                <PaneView key={p.id} pane={p} d={d} reg={reg} />
              ))}
          </div>
        ) : (
          focus && (
            <div className="grid h-full">
              <PaneView pane={focus} d={d} reg={reg} big />
            </div>
          )
        )}
        {d.toast && (
          <div className={`${pop} ${menu} absolute top-4 right-4 z-20 w-64 p-3`}>
            {d.toast === 'needs' ? (
              <>
                <div className="flex items-center gap-2 text-[12px] text-white">
                  <span className="size-2 animate-pulse-dot rounded-full bg-warn" />
                  Codex needs you
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-dim">fix/pty-resize · apply 1 migration?</div>
                <div className="mt-2.5 flex gap-2 text-[11px]">
                  <span ref={reg('approve')} className="rounded-md bg-[linear-gradient(180deg,#fff,#cfd6e0)] px-2.5 py-1 font-medium text-black">
                    Approve
                  </span>
                  <span className="rounded-md border border-white/10 px-2.5 py-1 text-dim">Open</span>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 text-[12px] text-white">
                <span className="text-[#7fd1a4]">✓</span> feat/checkout-vat merged into main
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function MockWindow({ d, reg }: { d: Demo; reg: Reg }) {
  const count = (s: Status) => d.worktrees.filter((w) => w.status === s).length
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[11px] bg-[radial-gradient(120%_80%_at_70%_0%,#111826_0%,#07090d_55%,#050607_100%)] text-left">
      <div className="flex min-h-0 flex-1">
        <Sidebar d={d} reg={reg} />
        <Center d={d} reg={reg} />
        <div className="w-[176px] shrink-0 border-l border-white/[0.06] p-3 font-mono text-[11px] text-dim">
          <div className="mb-2.5 flex gap-1 font-sans text-[11.5px]">
            <span className="rounded-md px-2 py-0.5 text-faint">Files</span>
            <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-white">Changes {d.changes.length > 0 && d.changes.length}</span>
          </div>
          {d.changes.map((c) => (
            <div key={c} className={`${pop} flex justify-between rounded-md px-1.5 py-1`}>
              <span className="truncate">{c}</span>
              <span className="text-warn">M</span>
            </div>
          ))}
          {d.changes.length === 0 && <div className="px-1.5 text-faint">No changes yet</div>}
        </div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-4 border-t border-white/[0.06] px-4 font-mono text-[10.5px] text-faint">
        <span>{Math.max(0, d.worktrees.length - 1)} agents</span>
        <span className={count('running') ? 'text-accent-hi' : ''}>{count('running')} running</span>
        <span className={count('needs') ? 'text-warn' : ''}>{count('needs')} needs you</span>
        <span className={count('done') ? 'text-[#7fd1a4]' : ''}>{count('done')} done</span>
        <span className="ml-auto">local · Windows</span>
      </div>
    </div>
  )
}
