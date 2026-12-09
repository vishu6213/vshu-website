import { motion } from 'framer-motion'
import { Check, LoaderCircle, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { AGENTS, type AgentId, type DiffLine, type Step } from './data'

export type StepState = 'running' | 'done' | 'awaiting' | 'rejected'
export type LiveStep = Step & { state: StepState; shown?: number }

export function AgentMark({ agent, className = 'size-3.5' }: { agent: AgentId; className?: string }) {
  if (agent === 'claude') return <img src="/assets/claude-logo.svg" alt="" className={`${className} shrink-0`} />
  const a = AGENTS[agent]
  return (
    <span
      className={`${className} inline-grid shrink-0 place-items-center rounded-[4px] font-mono text-[8.5px] leading-none font-bold text-black`}
      style={{ background: a.color }}
    >
      {a.letter}
    </span>
  )
}

export function IconBtn({
  label,
  onClick,
  children,
  active,
  className = '',
}: {
  label: string
  onClick?: () => void
  children: ReactNode
  active?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors ${
        active ? 'bg-white/10 text-white' : 'text-[#8b8f98] hover:bg-white/[0.06] hover:text-white'
      } ${className}`}
    >
      {children}
    </button>
  )
}

/** Renders `code` and **bold** inline marks. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith('`') && p.endsWith('`'))
          return (
            <code key={i} className="rounded bg-white/[0.07] px-1 py-px font-mono text-[11.5px] text-[#dbe5f4]">
              {p.slice(1, -1)}
            </code>
          )
        if (p.startsWith('**') && p.endsWith('**'))
          return (
            <strong key={i} className="font-semibold text-white">
              {p.slice(2, -2)}
            </strong>
          )
        if (p.startsWith('*') && p.endsWith('*') && p.length > 2)
          return (
            <em key={i} className="text-[#dbe5f4] not-italic">
              {p.slice(1, -1)}
            </em>
          )
        return <span key={i}>{p}</span>
      })}
    </>
  )
}

export function DiffView({ diff, compact }: { diff: DiffLine[]; compact?: boolean }) {
  return (
    <div className={`overflow-x-auto font-mono ${compact ? 'text-[11px]' : 'text-[12px]'} leading-[1.6]`}>
      {diff.map((l, i) => (
        <div
          key={i}
          className={`flex min-w-max gap-3 px-3 ${
            l.t === '+' ? 'bg-emerald-500/[0.09] text-emerald-200' : l.t === '-' ? 'bg-rose-500/[0.09] text-rose-200' : 'text-[#9a9ea8]'
          }`}
        >
          <span className="w-2 shrink-0 select-none opacity-70">{l.t === ' ' ? '' : l.t}</span>
          <span className="whitespace-pre">{l.s || ' '}</span>
        </div>
      ))}
    </div>
  )
}

export function Popover({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.98 }}
      transition={{ duration: 0.14 }}
      className={`absolute z-30 overflow-hidden rounded-xl border border-white/[0.1] bg-[#16171b] p-1 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)] ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function MenuItem({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-white/[0.07] ${active ? 'bg-white/[0.05]' : ''}`}
    >
      {children}
    </button>
  )
}

const KW = /\b(import|from|export|function|const|return|type|interface|as|let|if|else|new|default)\b/g

export function CodeView({ code }: { code: string }) {
  return (
    <div className="font-mono text-[12px] leading-[1.65]">
      {code.split('\n').map((line, i) => (
        <div key={i} className="flex hover:bg-white/[0.025]">
          <span className="w-10 shrink-0 pr-3 text-right text-[#4b4f58] select-none">{i + 1}</span>
          <span className="whitespace-pre text-[#c9ccd3]">
            {line.split(/('[^']*'|"[^"]*"|`[^`]*`|\/\/.*$|\/\*\*.*\*\/)/).map((part, j) =>
              /^['"`]/.test(part) ? (
                <span key={j} className="text-[#b5d9a5]">
                  {part}
                </span>
              ) : /^\/[/*]/.test(part) ? (
                <span key={j} className="text-[#6b6f78]">
                  {part}
                </span>
              ) : (
                <span key={j}>
                  {part.split(KW).map((w, k) =>
                    k % 2 === 1 ? (
                      <span key={k} className="text-[#c4a7f5]">
                        {w}
                      </span>
                    ) : (
                      w
                    ),
                  )}
                </span>
              ),
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

export function StepView({ s, onApprove, onOpenDiff }: { s: LiveStep; onApprove: (ok: boolean) => void; onOpenDiff: (path: string) => void }) {
  if (s.kind === 'think') {
    return (
      <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-2 text-[12.5px] text-[#8b8f98] italic">
        {s.state === 'running' ? (
          <span className="mt-0.5 bg-[linear-gradient(90deg,#6b6f78,#dbe5f4,#6b6f78)] bg-[length:200%_100%] bg-clip-text text-transparent [animation:shimmer_1.6s_linear_infinite]">
            {s.text}
          </span>
        ) : (
          <span>{s.text}</span>
        )}
      </motion.p>
    )
  }
  if (s.kind === 'text') {
    const shown = s.text.slice(0, s.shown ?? s.text.length)
    return (
      <div className="text-[13px] leading-relaxed text-[#dfe1e6]">
        <RichText text={shown} />
        {s.state === 'running' && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-white" />}
      </div>
    )
  }
  if (s.kind === 'worktrees') {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {s.names.map((w, i) => (
          <motion.div
            key={w.branch}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.45 }}
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2"
          >
            <div className="flex items-center gap-1.5 text-[11.5px] text-white">
              <AgentMark agent={w.agent} className="size-3" /> {AGENTS[w.agent].name}
            </div>
            <div className="mt-1 truncate font-mono text-[10.5px] text-[#8b8f98]">{w.branch}</div>
          </motion.div>
        ))}
      </motion.div>
    )
  }
  // tool
  const tone =
    s.tool === 'Bash' ? 'text-[#f5c26b]' : s.tool === 'Edit' || s.tool === 'Write' ? 'text-emerald-300' : 'text-accent-hi'
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-xl border bg-white/[0.02] ${
        s.state === 'awaiting' ? 'border-amber-300/40 shadow-[0_0_0_3px_rgba(252,211,77,0.08)]' : 'border-white/[0.07]'
      }`}
    >
      <div className="flex items-center gap-2 px-3 py-1.5 text-[12px]">
        <span className="grid size-3.5 place-items-center">
          {s.state === 'running' ? (
            <LoaderCircle className="size-3 animate-spin text-[#8b8f98]" />
          ) : s.state === 'done' ? (
            <Check className="size-3 text-emerald-400" />
          ) : s.state === 'rejected' ? (
            <X className="size-3 text-rose-300" />
          ) : (
            <span className="size-1.5 animate-pulse-dot rounded-full bg-amber-300" />
          )}
        </span>
        <span className={`font-medium ${tone}`}>{s.tool}</span>
        <span className="min-w-0 truncate font-mono text-[11.5px] text-[#c9ccd3]">{s.target}</span>
        {s.diff && s.state === 'done' && s.file && (
          <button type="button" onClick={() => onOpenDiff(s.file!)} className="ml-auto shrink-0 font-mono text-[10.5px] text-[#8b8f98] transition hover:text-white">
            <span className="text-emerald-300">+{s.diff.filter((l) => l.t === '+').length}</span>{' '}
            <span className="text-rose-300">−{s.diff.filter((l) => l.t === '-').length}</span> ↗
          </button>
        )}
      </div>
      {s.output && s.state !== 'running' && (
        <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} className="border-t border-white/[0.05] bg-black/30 px-3 py-1.5 font-mono text-[11px] leading-[1.6]">
          {s.output.map((o, i) => (
            <div key={i} className={`whitespace-pre ${o.includes('✗') || o.includes('failed') ? 'text-rose-300' : o.includes('✓') || o.includes('passed') ? 'text-emerald-300' : 'text-[#9a9ea8]'}`}>
              {o || ' '}
            </div>
          ))}
        </motion.div>
      )}
      {s.diff && (s.state === 'done' || s.state === 'awaiting') && (
        <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} className="max-h-44 overflow-y-auto border-t border-white/[0.05] py-1">
          <DiffView diff={s.diff} compact />
        </motion.div>
      )}
      {s.state === 'awaiting' && (
        <div className="flex items-center gap-2 border-t border-amber-300/20 bg-amber-300/[0.05] px-3 py-2 text-[12px]">
          <span className="mr-auto text-amber-100">Allow this edit?</span>
          <button type="button" onClick={() => onApprove(false)} className="h-7 rounded-lg border border-white/10 px-3 text-[#c9ccd3] transition hover:bg-white/[0.06]">
            Reject
          </button>
          <button type="button" onClick={() => onApprove(true)} className="h-7 rounded-lg bg-white px-3 font-medium text-black transition hover:bg-white/90">
            Approve
          </button>
        </div>
      )}
    </motion.div>
  )
}

/* ------------------------------------------------------- form controls */

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[22px] w-10 shrink-0 cursor-pointer rounded-full border transition-colors duration-300 ${
        on ? 'border-white/30 bg-[#d9dde4]' : 'border-white/10 bg-white/[0.08]'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 600, damping: 34 }}
        className={`absolute top-[2px] size-4 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.5)] ${on ? 'right-[2px] bg-[#0b0c0e]' : 'left-[2px] bg-[#8b8f98]'}`}
      />
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange, id }: { value: T; options: readonly T[]; onChange: (v: T) => void; id: string }) {
  return (
    <div className="flex shrink-0 rounded-lg border border-white/[0.08] bg-black/40 p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`relative h-7 min-w-16 cursor-pointer rounded-md px-3 text-[12px] font-medium transition-colors ${value === o ? 'text-white' : 'text-[#6b6f78] hover:text-[#c9ccd3]'}`}
        >
          {value === o && <motion.span layoutId={`seg-${id}`} transition={{ type: 'spring', stiffness: 500, damping: 36 }} className="absolute inset-0 rounded-md border border-white/10 bg-white/[0.09]" />}
          <span className="relative">{o}</span>
        </button>
      ))}
    </div>
  )
}
