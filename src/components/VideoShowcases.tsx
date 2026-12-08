import { motion } from 'framer-motion'
import { Bug, Globe, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Reveal } from './ui'

type ShowcaseSpec = {
  id: string
  index: string
  label: string
  title: string
  accentTitle: string
  description: string
  bullets: readonly string[]
  src: string
  windowTitle: string
  badge: string
  duration: number
  accentColor: string
  glowClass: string
  badgeClass: string
  barGradient: string
  icon: typeof Sparkles
  reverse?: boolean
}

const SHOWCASES: readonly ShowcaseSpec[] = [
  {
    id: 'pro-prompts',
    index: '01',
    label: 'Prompt Flow in Vshu',
    title: 'Prompts have personality.',
    accentTitle: 'Watch every beat land.',
    description:
      'Use natural, concise prompts across Claude, Codex, OpenCode, and Antigravity — every instruction translates into focused code and UI action.',
    bullets: [
      'Switch models per tab without losing thread context',
      'Stream structured tool calls, diffs, and previews live',
      'Ship clean multi-file edits from a single prompt',
    ],
    src: '/assets/vshu-clawd-loop.mp4',
    windowTitle: 'How to use models in Vshu like a pro',
    badge: 'Prompt Flow',
    duration: 27,
    accentColor: '#f09b7e',
    glowClass: 'shadow-[0_24px_70px_-28px_rgba(217,119,87,0.28),inset_0_1px_0_rgba(255,255,255,0.08)]',
    badgeClass: 'border-[#D97757]/35 bg-[#D97757]/10 text-[#f09b7e]',
    barGradient: 'bg-[linear-gradient(90deg,#D97757,#f5c26b)]',
    icon: Sparkles,
  },
  {
    id: 'bug-finder',
    index: '02',
    label: 'Autonomous Bug Finder',
    title: 'Spot every bug.',
    accentTitle: 'Corner and fix it fast.',
    description:
      'When tests fail or regressions appear, Vshu agents trace the failure path, isolate the root cause, and verify the patch automatically.',
    bullets: [
      'Pinpoint failing lines across isolated Git worktrees',
      'Reproduce edge cases and run targeted vitest checks',
      'Review unified diffs inline before anything merges',
    ],
    src: '/assets/vshu-bug-finder.mp4',
    windowTitle: 'Vshu Bug Finder · Autonomous Hunt',
    badge: 'Auto-Triage',
    duration: 15.5,
    accentColor: '#6ce0be',
    glowClass: 'shadow-[0_24px_70px_-28px_rgba(63,180,149,0.28),inset_0_1px_0_rgba(255,255,255,0.08)]',
    badgeClass: 'border-[#3FB495]/35 bg-[#3FB495]/10 text-[#6ce0be]',
    barGradient: 'bg-[linear-gradient(90deg,#3FB495,#D97757)]',
    icon: Bug,
    reverse: true,
  },
  {
    id: 'chrome-automation',
    index: '03',
    label: 'Human-in-the-Loop Automation',
    title: 'Real browser automation.',
    accentTitle: 'Human in the loop.',
    description:
      'Drive your live Chrome tabs with a visible cursor via the Vshu Chrome Extension — and take over effortlessly whenever login or verification needs you.',
    bullets: [
      'Turn-1 Chrome control across OpenCode, Claude & Codex',
      'Visible live cursor for clicks, typing, and snapshots',
      'Clean pause & handoff for 2FA, logins, and approvals',
    ],
    src: '/assets/vshu-browser-automation.mp4',
    windowTitle: 'Vshu Chrome Extension · Live Automation',
    badge: 'Live Cursor',
    duration: 22,
    accentColor: '#7dd3fc',
    glowClass: 'shadow-[0_24px_70px_-28px_rgba(26,115,232,0.28),inset_0_1px_0_rgba(255,255,255,0.08)]',
    badgeClass: 'border-[#1a73e8]/40 bg-[#1a73e8]/15 text-sky-300',
    barGradient: 'bg-[linear-gradient(90deg,#1a73e8,#a78bfa)]',
    icon: Globe,
  },
] as const

function ShowcaseRow({ item }: { item: ShowcaseSpec }) {
  const [currentTime, setCurrentTime] = useState(0)
  const Icon = item.icon

  const progress = Math.min(100, Math.max(0, (currentTime / item.duration) * 100))

  return (
    <section id={item.id} className="relative py-10 sm:py-20">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Editorial copy column */}
          <Reveal className={`lg:col-span-5 ${item.reverse ? 'lg:order-2' : ''}`}>
            <p className="font-mono text-[11px] tracking-[0.14em] text-faint uppercase">
              <span className="text-dim">{item.index}</span> / {item.label}
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3.4vw,2.65rem)] leading-[1.06] font-semibold text-white">
              {item.title} <span className="text-dim">{item.accentTitle}</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-dim">{item.description}</p>
            <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
              {item.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5 text-sm text-fg/90">
                  <span
                    className="mt-2 size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          {/* Compact Obsidian video frame */}
          <Reveal className={`lg:col-span-7 ${item.reverse ? 'lg:order-1' : ''}`}>
            <div
              className={`overflow-hidden rounded-xl border border-line bg-[#06070a]/95 sm:rounded-2xl ${item.glowClass}`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-line bg-white/[0.025] px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                    <span className="size-2 rounded-full bg-white/15" />
                    <span className="size-2 rounded-full bg-white/15" />
                    <span className="size-2 rounded-full bg-white/15" />
                  </div>
                  <span className="truncate font-mono text-[11px] text-dim">{item.windowTitle}</span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${item.badgeClass}`}
                  >
                    <Icon className="size-2.5" />
                    {item.badge}
                  </span>
                </div>
              </div>

              <div className="relative bg-black">
                <video
                  src={item.src}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="block aspect-video w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 shadow-[inset_0_0_28px_rgba(0,0,0,0.45)]"
                />
              </div>

              <div className="h-0.5 w-full bg-white/[0.06]">
                <motion.div className={`h-full ${item.barGradient}`} style={{ width: `${progress}%` }} />
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function VideoShowcases() {
  return (
    <div className="relative">
      {SHOWCASES.map((item) => (
        <ShowcaseRow key={item.id} item={item} />
      ))}
    </div>
  )
}
