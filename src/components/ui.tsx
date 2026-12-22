import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useLatestInstallerUrl } from '../lib/links'
import { useReduced } from '../lib/motion'

export function GithubIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.53.1.72-.23.72-.51v-1.8c-2.92.63-3.54-1.41-3.54-1.41-.48-1.21-1.17-1.53-1.17-1.53-.96-.65.07-.64.07-.64 1.06.07 1.62 1.09 1.62 1.09.94 1.61 2.47 1.15 3.07.88.1-.68.37-1.15.67-1.41-2.33-.26-4.78-1.17-4.78-5.19 0-1.15.41-2.09 1.09-2.82-.11-.27-.47-1.34.1-2.79 0 0 .89-.28 2.91 1.08a10.1 10.1 0 0 1 5.3 0c2.02-1.36 2.91-1.08 2.91-1.08.57 1.45.21 2.52.1 2.79.68.73 1.09 1.67 1.09 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.62.73.51A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
    </svg>
  )
}

export function WindowsIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3 5.1 10.4 4v7.2H3V5.1Zm8.4-1.2L21 2.5v8.7h-9.6V3.9ZM3 12.8h7.4V20L3 18.9v-6.1Zm8.4 0H21v8.7l-9.6-1.4v-7.3Z" />
    </svg>
  )
}

/** Small monogram square used for agents without a logo asset. */
export function AgentGlyph({ agent, className = 'size-5' }: { agent: string; className?: string }) {
  if (agent === 'Claude Code') {
    return <img src="/assets/claude-logo.svg" alt="" className={`${className} shrink-0`} aria-hidden="true" />
  }
  const letter = agent.trim()[0] ?? '?'
  return (
    <span
      aria-hidden="true"
      className={`${className} inline-grid shrink-0 place-items-center rounded-[5px] border border-line-strong bg-steel font-mono text-[10px] leading-none font-medium text-accent-hi`}
    >
      {letter}
    </span>
  )
}

export function DownloadButton({ size = 'md', className = '' }: { size?: 'md' | 'lg'; className?: string }) {
  const downloadUrl = useLatestInstallerUrl()
  const pad = size === 'lg' ? 'h-12 px-6 text-[14.5px] sm:h-13 sm:px-7 sm:text-[15px]' : 'h-11 px-5 text-sm'
  return (
    <a
      href={downloadUrl}
      download
      className={`group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[linear-gradient(180deg,#ffffff,#d5dbe4)] font-medium text-black shadow-[inset_0_-1px_0_rgba(0,0,0,0.25),0_10px_40px_-12px_rgba(219,229,244,0.55)] transition-transform duration-200 hover:-translate-y-px ${pad} ${className}`}
    >
      <WindowsIcon className="size-4" />
      Download for Windows
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[150%] skew-x-[-18deg] bg-white/70 blur-[2px] transition-transform duration-700 group-hover:translate-x-[380%]"
      />
    </a>
  )
}

/** Blur-to-sharp lift on first scroll into view. Transform/opacity/filter only. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const reduced = useReduced()
  if (reduced) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 1.05, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

/** Editorial section header: index + label on a hairline, headline left, lede right. */
export function SectionHead({
  index,
  label,
  title,
  lede,
}: {
  index: string
  label: string
  title: ReactNode
  lede: ReactNode
}) {
  const reduced = useReduced()
  const view = { once: true, margin: '0px 0px -14% 0px' } as const
  const ease = [0.16, 1, 0.3, 1] as const
  return (
    <header className="mb-10 sm:mb-16">
      <div className="mb-6 flex items-center gap-4 font-mono text-[11px] tracking-[0.14em] text-faint uppercase sm:mb-8">
        <motion.span
          className="text-accent"
          initial={reduced ? undefined : { opacity: 0, x: -14 }}
          whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
          viewport={view}
          transition={{ duration: 0.8, ease }}
        >
          {index}
        </motion.span>
        <motion.span
          initial={reduced ? undefined : { opacity: 0, x: -10 }}
          whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
          viewport={view}
          transition={{ duration: 1.1, delay: 0.08, ease }}
        >
          {label}
        </motion.span>
        <motion.span
          className="hairline flex-1 origin-left"
          initial={reduced ? undefined : { scaleX: 0 }}
          whileInView={reduced ? undefined : { scaleX: 1 }}
          viewport={view}
          transition={{ duration: 1.4, delay: 0.15, ease }}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-end">
        <motion.h2
          className="font-display text-[clamp(1.95rem,5vw,4.1rem)] leading-[0.98] font-semibold text-balance text-white sm:text-[clamp(2.1rem,5vw,4.1rem)] lg:col-span-7"
          initial={reduced ? undefined : { opacity: 0, y: '0.5em' }}
          whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
          viewport={view}
          transition={{ duration: 1.25, delay: 0.1, ease }}
        >
          {title}
        </motion.h2>
        <Reveal className="lg:col-span-4 lg:col-start-9" delay={0.3}>
          <p className="max-w-md text-[15px] leading-relaxed text-dim sm:text-base">{lede}</p>
        </Reveal>
      </div>
    </header>
  )
}

export type Status = 'queued' | 'running' | 'needs-you' | 'done' | 'failed'

const STATUS_STYLE: Record<Status, { label: string; dot: string; text: string }> = {
  queued: { label: 'queued', dot: 'bg-faint', text: 'text-faint' },
  running: { label: 'running', dot: 'bg-accent animate-pulse-dot', text: 'text-accent-hi' },
  'needs-you': { label: 'needs you', dot: 'bg-warn animate-pulse-dot', text: 'text-warn' },
  done: { label: 'done', dot: 'bg-white', text: 'text-white' },
  failed: { label: 'failed', dot: 'bg-bad', text: 'text-bad' },
}

export function StatusChip({ status }: { status: Status }) {
  const s = STATUS_STYLE[status]
  return (
    <span
      className={`inline-flex h-5 items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-2 font-mono text-[10px] tracking-wide ${s.text}`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

/** Windows-style caption buttons for mock app windows. */
export function WindowControls() {
  return (
    <div className="flex items-center gap-3.5 text-faint" aria-hidden="true">
      <span className="h-px w-2.5 bg-current" />
      <span className="size-2.5 border border-current" />
      <span className="relative size-2.5">
        <span className="absolute top-1/2 left-0 h-px w-full rotate-45 bg-current" />
        <span className="absolute top-1/2 left-0 h-px w-full -rotate-45 bg-current" />
      </span>
    </div>
  )
}
