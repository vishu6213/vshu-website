import { motion, useInView, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { Fragment, useRef } from 'react'
import { useReduced } from '../lib/motion'
import { DownloadButton } from './ui'

const ease = [0.16, 1, 0.3, 1] as const
const LINES = ['Parallel agents,', 'separate worktrees,', 'one window.']
const LEDE =
  'Vshu runs Claude Code, Codex, OpenCode and 35+ other CLI agents side by side. Every task gets a real git worktree, its own terminal, a browser the agent can drive, and a diff you review before anything merges.'

const SPRING = { stiffness: 110, damping: 24, mass: 0.5, restDelta: 0.0005 }

export function Hero() {
  const reduced = useReduced()
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const ledeRef = useRef<HTMLParagraphElement>(null)

  // headline: lines glide in from alternating sides and the tracking tightens as it scrolls up
  const { scrollYProgress: h1Raw } = useScroll({ target: h1Ref, offset: ['start end', 'center 45%'] })
  const h1P = useSpring(h1Raw, SPRING)
  // lede: words light up from dim to white, scrubbed by scroll
  const { scrollYProgress: ledeP } = useScroll({ target: ledeRef, offset: ['start 88%', 'end 55%'] })
  const rise = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 26 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '0px 0px -10% 0px' },
          transition: { duration: 1, delay, ease },
        }

  return (
    <section id="overview" className="relative z-10 -mt-[45svh] scroll-mt-0 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16">
      {/* faint horizon light behind the mark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[760px] [mask-image:linear-gradient(to_bottom,transparent,#000_35%)] bg-[radial-gradient(60%_55%_at_30%_35%,rgba(169,191,223,0.10),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
        <motion.p {...rise(0)} className="mb-5 flex items-center gap-3 text-[13.5px] text-dim sm:mb-7">
          <motion.span
            aria-hidden="true"
            className="block h-px w-10 origin-left bg-white/30"
            initial={reduced ? undefined : { scaleX: 0 }}
            whileInView={reduced ? undefined : { scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.2, delay: 0.2, ease }}
          />
          Now on Windows 10 &amp; 11
        </motion.p>

        <h1
          ref={h1Ref}
          className="font-display text-[clamp(2.15rem,8.4vw,2.75rem)] leading-[0.95] font-semibold text-white sm:text-[clamp(2.5rem,6.1vw,5.5rem)] sm:leading-[0.93] lg:whitespace-nowrap"
        >
          {LINES.map((line, li) => (
            <HeadlineLine key={line} line={line} li={li} progress={h1P} reduced={reduced} />
          ))}
        </h1>

        <p ref={ledeRef} className="mt-5 max-w-[34rem] text-[15.5px] leading-relaxed text-white sm:mt-7 sm:text-lg">
          {reduced
            ? LEDE
            : LEDE.split(' ').map((w, i, all) => (
                <ScrubWord key={i} word={w} i={i} n={all.length} progress={ledeP} />
              ))}
        </p>

        <motion.div {...rise(0.15)} className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center">
          <DownloadButton size="lg" className="w-full sm:w-auto" />
        </motion.div>

        <motion.p {...rise(0.25)} className="mt-4 text-[13px] text-faint sm:mt-5">
          Signs in with the Claude, Codex, OpenCode and Gemini accounts you already pay for. We add nothing on top.
        </motion.p>

        {/* the agent tiles float here first; scrolling drops them down the page (see AgentRain) */}
        <div data-rain-home aria-hidden="true" className="relative mt-10 h-[44svh] min-h-[280px] sm:mt-12 sm:h-[52svh] sm:min-h-[380px]" />
      </div>
    </section>
  )
}

function HeadlineLine({
  line,
  li,
  progress,
  reduced,
}: {
  line: string
  li: number
  progress: MotionValue<number>
  reduced: boolean
}) {
  const dir = li % 2 === 0 ? -1 : 1
  const x = useTransform(progress, [0, 1], [`${dir * 7}vw`, '0vw'])
  const words = line.split(' ')
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -8% 0px' })
  return (
    <motion.span
      ref={ref}
      className={`block ${li === 2 ? 'pb-[0.08em]' : ''}`}
      style={reduced ? undefined : { x }}
      initial={reduced ? undefined : 'hidden'}
      animate={reduced ? undefined : inView ? 'show' : 'hidden'}
    >
      {words.map((word, wi) => (
        <Fragment key={word + wi}>
        <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-top">
          <motion.span
            className={`inline-block ${li === 2 ? 'chrome' : ''}`}
            variants={{
              hidden: { y: '105%', rotate: 4 },
              show: { y: '0%', rotate: 0, transition: { duration: 1.1, delay: 0.06 + li * 0.12 + wi * 0.07, ease } },
            }}
          >
            {word}
          </motion.span>
        </span>
        {wi < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </motion.span>
  )
}

function ScrubWord({ word, i, n, progress }: { word: string; i: number; n: number; progress: MotionValue<number> }) {
  const start = i / n
  const opacity = useTransform(progress, [start, Math.min(1, start + 3 / n)], [0.22, 1])
  return (
    <>
      <motion.span style={{ opacity }}>{word}</motion.span>{' '}
    </>
  )
}
