import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import { useInView, useReduced } from '../lib/motion'
import { scrollToTarget } from '../lib/smoothScroll'
import { AgentGlyph } from './ui'

const ease = [0.16, 1, 0.3, 1] as const
const TASK = 'Fix the login redirect bug'

const BEATS = [
  { title: 'One task.', body: 'Type what you want done, the way you would tell a teammate.' },
  { title: 'Four worktrees.', body: 'Each agent gets its own git worktree on its own branch. Nobody edits the same checkout.' },
  { title: 'All working at once.', body: 'Claude Code, Codex, OpenCode and Gemini run side by side, each in its own terminal.' },
  { title: 'You review one diff.', body: 'Read what changed, pin notes to lines, send them back. Nothing merges until you say so.' },
  { title: 'Merge.', body: 'Approved branches go back into main. Then start the next one.' },
]

const LANES = [
  { agent: 'Claude Code', color: '#d97757', branch: 'feat/checkout-vat', add: 71, del: 9, lines: ['Read src/billing/checkout.ts', 'Edit checkout.ts +12'] },
  { agent: 'Codex', color: '#8e9bff', branch: 'fix/pty-resize', add: 28, del: 11, lines: ['$ rg -n "resize(" src', 'patch pane.ts'] },
  { agent: 'OpenCode', color: '#e8ecf3', branch: 'chore/vite-8', add: 34, del: 19, lines: ['$ pnpm up vite@8', 'build ok in 1.7s'] },
  { agent: 'Gemini', color: '#4f9bff', branch: 'test/login-e2e', add: 52, del: 0, lines: ['open /login in browser', '3 checks passed'] },
]

const DIFF: Array<{ k: ' ' | '+' | '-'; t: string }> = [
  { k: ' ', t: 'export function total(cart: Cart) {' },
  { k: '-', t: '  const sub = applyCoupons(cart.items)' },
  { k: '-', t: '  return sub * (1 + VAT)' },
  { k: '+', t: '  const taxed = withVat(cart.items)' },
  { k: '+', t: '  const sub = applyCoupons(taxed)' },
  { k: '+', t: '  return round(sub, 2)' },
  { k: ' ', t: '}' },
]

/**
 * Scene geometry, in scene pixels. The whole 3D scene is laid out in a fixed coordinate box and
 * scaled to fit the stage, so SVG connectors and cards share exact coordinates (no stretched strokes).
 */
type Layout = {
  W: number
  H: number
  cardW: number
  cardH: number
  taskW: number
  task0: [number, number]
  task1: [number, number]
  cards: Array<[number, number]>
  stack: [number, number]
  diffW: number
  /** centre and width of the "main" card the worktrees merge into */
  mainC: [number, number]
  mainW: number
  /** where each worktree card flies in from for the merge */
  flyFrom: Array<[number, number]>
  tilt: number
}

const DESKTOP: Layout = {
  W: 1000,
  H: 625,
  cardW: 212,
  cardH: 150,
  taskW: 470,
  task0: [500, 300],
  task1: [500, 105],
  cards: [
    [140, 405],
    [380, 405],
    [620, 405],
    [860, 405],
  ],
  stack: [500, 320],
  diffW: 580,
  mainC: [500, 312],
  mainW: 420,
  flyFrom: [
    [110, 70],
    [890, 90],
    [130, 590],
    [870, 570],
  ],
  tilt: 1,
}

const MOBILE: Layout = {
  W: 600,
  H: 820,
  cardW: 262,
  cardH: 150,
  taskW: 500,
  task0: [300, 400],
  task1: [300, 95],
  cards: [
    [155, 365],
    [445, 365],
    [155, 610],
    [445, 610],
  ],
  stack: [300, 420],
  diffW: 560,
  mainC: [300, 420],
  mainW: 380,
  flyFrom: [
    [90, 90],
    [510, 120],
    [100, 760],
    [500, 730],
  ],
  tilt: 0.7,
}

const TASK_H = 132

/** Connector from the task card down to a worktree card, as one smooth cubic. */
function connectorPath(L: Layout, i: number) {
  const [tx, ty] = L.task1
  const [cx, cy] = L.cards[i]
  const y0 = ty + (TASK_H * 0.86) / 2
  const y1 = cy - L.cardH / 2
  const mid = (y1 - y0) * 0.55
  return `M${tx} ${y0} C${tx} ${y0 + mid}, ${cx} ${y1 - mid}, ${cx} ${y1}`
}

const mq = '(max-width: 767px)'
function subscribe(cb: () => void) {
  const m = window.matchMedia(mq)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
function useIsMobile() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mq).matches,
    () => false,
  )
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function ScrollStory() {
  const reduced = useReduced()
  if (reduced) return <StaticStory />
  return <PinnedStory />
}

function StaticStory() {
  return (
    <section id="how-it-works" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <p className="mb-8 font-mono text-[11px] tracking-[0.14em] text-faint uppercase">How it works</p>
        <ol className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
          {BEATS.map((b, i) => (
            <li key={b.title} className="bg-black p-6">
              <span className="font-mono text-[11px] text-accent">0{i + 1}</span>
              <h3 className="mt-3 font-display text-2xl font-semibold text-white">{b.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-dim">{b.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function PinnedStory() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const mobile = useIsMobile()
  const L = mobile ? MOBILE : DESKTOP
  const inView = useInView(stageRef)
  const [beat, setBeat] = useState(0)
  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.5, restDelta: 0.0005 })

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const next = Math.min(BEATS.length - 1, Math.floor(v * BEATS.length * 0.9999))
    setBeat((b) => (b === next ? b : next))
  })

  // fit the fixed-size scene into the stage (motion value: no re-render on resize)
  const fit = useMotionValue(0.8)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      // the tilted floor projects shorter than it is, so height can be a little tighter than width
      fit.set(Math.max(0.3, Math.min((r.width * 1.12) / L.W, r.height / (L.H * 0.78))))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit, L.W, L.H])

  // cursor: the camera leans toward the pointer
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const smx = useSpring(mx, { stiffness: 60, damping: 16 })
  const smy = useSpring(my, { stiffness: 60, damping: 16 })
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1)
    my.set(((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const onLeave = () => {
    mx.set(0)
    my.set(0)
  }

  // camera: an isometric-ish orbit that flattens for reading the diff, then pulls back for the merge
  const camXBase = useTransform(p, [0, 0.12, 0.24, 0.4, 0.6, 0.72, 0.84, 1], [14, 22, 38, 26, 18, 8, 30, 26])
  const camZBase = useTransform(p, [0, 0.12, 0.24, 0.4, 0.6, 0.72, 0.84, 1], [-3, -6, -11, -5, -2, 0, -7, -5])
  const camX = useTransform([camXBase, smy], ([b, m]: number[]) => b * L.tilt - m * 4)
  const camZ = useTransform([camZBase, smx], ([b, m]: number[]) => b * L.tilt + m * 4)
  const camY = useTransform([camXBase, smx], ([, m]: number[]) => m * 3)

  const jump = (i: number) => {
    const el = wrapRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const span = el.offsetHeight - window.innerHeight
    scrollToTarget(top + span * ((i + 0.35) / BEATS.length))
  }

  // task card
  const taskX = L.task0[0] - L.taskW / 2
  const taskY = useTransform(p, [0, 0.2, 0.32], [L.task0[1] - TASK_H / 2, L.task0[1] - TASK_H / 2, L.task1[1] - TASK_H / 2])
  const taskZ = useTransform(p, [0, 0.08, 0.2, 0.32], [10, 60, 60, 40])
  const taskTilt = useTransform(p, [0, 0.08, 0.32], [0, -18, -6])
  const taskScale = useTransform(p, [0, 0.06, 0.2, 0.32], [0.97, 1, 1, 0.86])
  const taskOpacity = useTransform(p, [0, 0.6, 0.66], [1, 1, 0])
  const taskShadow = useTransform(p, [0, 0.08, 0.6, 0.66], [0.6, 0.9, 0.9, 0])

  // connectors
  const lineDraw = useTransform(p, [0.21, 0.35], [0, 1])
  const lineOpacity = useTransform(p, [0.2, 0.23, 0.6, 0.66], [0, 1, 1, 0])

  // diff slab
  const [sx, sy] = L.stack
  const diffOpacity = useTransform(p, [0.62, 0.69, 0.8, 0.85], [0, 1, 1, 0])
  const diffZ = useTransform(p, [0.62, 0.7, 0.8, 0.85], [-90, 30, 30, -40])
  const diffTilt = useTransform(p, [0.62, 0.7], [24, 0])
  const diffScale = useTransform(p, [0.62, 0.7, 0.8, 0.85], [0.86, 1, 1, 0.92])
  const noteOpacity = useTransform(p, [0.72, 0.75], [0, 1])
  const approveFill = useTransform(p, [0.76, 0.79], [0, 1])

  // merge: the worktree cards fly into one "main" card, one after another
  const mainOpacity = useTransform(p, [0.79, 0.83], [0, 1])
  const mainZ = useTransform(p, [0.79, 0.84], [-60, 24])
  const mainTilt = useTransform(p, [0.79, 0.84], [18, 0])
  const bumpIn = [0, ...LAND.flatMap((l) => [l - 0.001, l + 0.006, l + 0.018]), 1]
  const bumpOut = [1, ...LAND.flatMap(() => [1, 0.955, 1]), 1]
  const mainBump = useTransform(p, bumpIn, bumpOut)
  const mainScale = useTransform([mainBump, mainOpacity], ([b, o]: number[]) => b * (0.9 + o * 0.1) * MAIN_SCALE)
  const doneGlow = useTransform(p, [0.952, 0.972], [0, 1])
  const doneY = useTransform(p, [0.952, 0.972], [8, 0])
  const finalOpacity = useTransform(p, [0.955, 0.985], [0, 1])
  const finalY = useTransform(p, [0.955, 0.985], [24, 0])
  const seg0 = useTransform(p, [LAND[0] - 0.004, LAND[0] + 0.01], [0, 1])
  const seg1 = useTransform(p, [LAND[1] - 0.004, LAND[1] + 0.01], [0, 1])
  const seg2 = useTransform(p, [LAND[2] - 0.004, LAND[2] + 0.01], [0, 1])
  const seg3 = useTransform(p, [LAND[3] - 0.004, LAND[3] + 0.01], [0, 1])
  const segs = [seg0, seg1, seg2, seg3]

  const railFill = useTransform(p, [0, 1], [0, 1])
  const flowing = inView && (beat === 1 || beat === 2)

  return (
    <section id="how-it-works" aria-label="How Vshu works" className="relative">
      <style>{`
        @keyframes story-send { 0% { transform: scale(1); opacity: 0.8 } 100% { transform: scale(1.12, 1.5); opacity: 0 } }
        .story-send { animation: story-send 0.9s cubic-bezier(.16,1,.3,1) both; }
        .story-card {
          background:
            linear-gradient(140deg, rgba(255,255,255,0.10), rgba(255,255,255,0.02) 38%, transparent 60%),
            linear-gradient(180deg, #17191d, #0b0c0e);
          border: 1px solid rgba(255,255,255,0.12);
          /* stacked hard shadows read as the card's thickness on the tilted floor */
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.14),
            0 1px 0 #24272c, 0 2px 0 #1f2226, 0 3px 0 #1b1d21, 0 4px 0 #17191c, 0 5px 0 #141518, 0 6px 0 #101113,
            0 30px 60px -30px rgba(0,0,0,0.9);
        }
      `}</style>
      <div ref={wrapRef} className="relative" style={{ height: '480svh' }}>
        <div className="sticky top-0 flex h-svh flex-col overflow-hidden">
          <div className="relative mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-4 px-5 pt-20 pb-6 sm:px-8 md:flex-row md:items-center md:gap-8 md:pt-16">
            {/* copy + rail */}
            <div className="relative z-10 flex shrink-0 gap-5 md:w-[32%] md:flex-col md:gap-8">
              <div className="min-w-0 flex-1 md:flex-none">
                <p className="mb-3 flex items-center gap-3 font-mono text-[11px] tracking-[0.14em] text-faint uppercase md:mb-5">
                  <span className="text-accent">How it works</span>
                  <span className="tabular-nums">0{beat + 1} / 0{BEATS.length}</span>
                </p>
                <div className="relative h-[7.5rem] md:h-[15rem]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div key={beat} className="absolute inset-x-0 top-0" initial="in" animate="on" exit="out">
                      {/* big ghost step number drifting behind the title */}
                      <motion.span
                        aria-hidden="true"
                        variants={{ in: { opacity: 0, x: 30 }, on: { opacity: 1, x: 0 }, out: { opacity: 0, x: -30 } }}
                        transition={{ duration: 0.9, ease }}
                        className="pointer-events-none absolute -top-[0.32em] -left-[0.06em] -z-10 hidden font-display text-[9rem] leading-none font-semibold text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,0.07)] md:block"
                      >
                        0{beat + 1}
                      </motion.span>
                      <h2 data-rain-collider className="w-fit max-w-full overflow-hidden pb-[0.08em] font-display text-[clamp(2rem,4.6vw,4.2rem)] leading-[0.95] font-semibold text-white">
                        <motion.span
                          className="inline-block"
                          variants={{ in: { y: '105%', rotate: 4 }, on: { y: '0%', rotate: 0 }, out: { y: '-105%', rotate: -3 } }}
                          transition={{ duration: 0.75, ease }}
                        >
                          {beat === BEATS.length - 1 ? <span className="chrome">{BEATS[beat].title}</span> : BEATS[beat].title}
                        </motion.span>
                      </h2>
                      <motion.p
                        variants={{ in: { opacity: 0, y: 16 }, on: { opacity: 1, y: 0 }, out: { opacity: 0, y: -10 } }}
                        transition={{ duration: 0.6, delay: 0.12, ease }}
                        data-rain-collider
                        className="mt-3 max-w-sm text-[14.5px] leading-relaxed text-dim md:mt-5 md:text-base"
                      >
                        {BEATS[beat].body}
                      </motion.p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <nav aria-label="Story steps" className="flex shrink-0 flex-col gap-1.5 md:flex-row md:gap-2">
                {BEATS.map((b, i) => (
                  <RailButton key={b.title} i={i} active={beat === i} done={beat > i} p={railFill} onClick={() => jump(i)} label={b.title} />
                ))}
              </nav>
            </div>

            {/* 3D stage */}
            <div ref={stageRef} className="relative min-h-[360px] flex-1 self-stretch" onPointerMove={onMove} onPointerLeave={onLeave}>
              <motion.div
                style={{ scale: fit, width: L.W, height: L.H, x: '-50%', y: '-50%', perspective: 1700 }}
                className="absolute top-1/2 left-1/2 [mask-image:radial-gradient(ellipse_60%_62%_at_50%_50%,#000_72%,transparent_100%)]"
              >
                <motion.div
                  style={{ rotateX: camX, rotateZ: camZ, rotateY: camY, transformStyle: 'preserve-3d' }}
                  className="relative size-full"
                >
                  {/* connectors, at card height */}
                  <motion.svg
                    style={{ opacity: lineOpacity, z: 44 }}
                    className="pointer-events-none absolute inset-0 overflow-visible"
                    width={L.W}
                    height={L.H}
                    viewBox={`0 0 ${L.W} ${L.H}`}
                    aria-hidden="true"
                  >
                    {LANES.map((lane, i) => (
                      <g key={lane.branch}>
                        <motion.path d={connectorPath(L, i)} fill="none" stroke="rgba(169,191,223,0.18)" strokeWidth={8} strokeLinecap="round" style={{ pathLength: lineDraw }} />
                        <motion.path d={connectorPath(L, i)} fill="none" stroke="rgba(219,229,244,0.75)" strokeWidth={1.8} strokeLinecap="round" style={{ pathLength: lineDraw }} />
                      </g>
                    ))}
                    {flowing
                      ? LANES.map((lane, i) => (
                          <circle key={lane.branch} r={4.5} fill="#fff">
                            <animateMotion dur={`${1.3 + i * 0.17}s`} repeatCount="indefinite" path={connectorPath(L, i)} />
                          </circle>
                        ))
                      : null}
                  </motion.svg>

                  {/* task card */}
                  <ContactShadow x={L.task0[0]} y={taskY} w={L.taskW} h={TASK_H} opacity={taskShadow} offsetY={TASK_H / 2} />
                  <motion.div
                    style={{ x: taskX, y: taskY, z: taskZ, rotateX: taskTilt, scale: taskScale, opacity: taskOpacity, width: L.taskW, height: TASK_H }}
                    className="story-card absolute top-0 left-0 rounded-[22px] px-5 py-4 will-change-transform"
                  >
                    <TaskPrompt active={inView && beat === 0} />
                  </motion.div>

                  {/* worktree cards */}
                  {LANES.map((lane, i) => (
                    <BranchCard key={lane.branch} lane={lane} i={i} p={p} L={L} beat={beat} />
                  ))}

                  {/* diff slab */}
                  <motion.div
                    style={{
                      x: sx - L.diffW / 2,
                      y: sy - 150,
                      z: diffZ,
                      rotateX: diffTilt,
                      scale: diffScale,
                      opacity: diffOpacity,
                      width: L.diffW,
                    }}
                    className="story-card pointer-events-none absolute top-0 left-0 overflow-hidden rounded-[20px]"
                  >
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-[12px] text-faint">
                      <span className="truncate">src/billing/checkout.ts</span>
                      <span>
                        <span className="text-white">+71</span> <span className="text-bad">−9</span>
                      </span>
                    </div>
                    <div className="py-2 font-mono text-[13px]">
                      {DIFF.map((l, li) => (
                        <DiffLine key={li} line={l} li={li} p={p} />
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
                      <motion.span style={{ opacity: noteOpacity }} className="truncate rounded-md border border-line bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-accent-hi">
                        note on L5 · round after VAT
                      </motion.span>
                      <span className="relative shrink-0 overflow-hidden rounded-full border border-line-strong px-3 py-1 text-[13px] text-white">
                        <motion.span style={{ scaleX: approveFill }} className="absolute inset-0 origin-left bg-white" />
                        <span className="relative mix-blend-difference">Approve</span>
                      </span>
                    </div>
                  </motion.div>

                  {/* merge: main card, and the four worktree cards flying into it */}
                  <motion.div
                    style={{
                      x: L.mainC[0] - L.mainW / 2,
                      y: L.mainC[1] - MAIN_H / 2,
                      z: mainZ,
                      rotateX: mainTilt,
                      scale: mainScale,
                      opacity: mainOpacity,
                      width: L.mainW,
                      height: MAIN_H,
                    }}
                    className="story-card pointer-events-none absolute top-0 left-0 rounded-[22px]"
                  >
                    <motion.span
                      aria-hidden="true"
                      style={{ opacity: doneGlow }}
                      className="absolute -inset-px rounded-[22px] border border-white/15"
                    />
                    <div className="relative flex h-full flex-col px-5 pt-4 pb-3.5">
                      <div className="flex items-center justify-between font-mono text-[12px] text-faint">
                        <span>
                          acme-web · <span className="text-white">main</span>
                        </span>
                        <span className="tabular-nums">git log</span>
                      </div>
                      <div className="mt-3 flex gap-1.5">
                        {LANES.map((lane, i) => (
                          <span key={lane.branch} className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                            <motion.span style={{ scaleX: segs[i], background: lane.color }} className="block h-full origin-left rounded-full" />
                          </span>
                        ))}
                      </div>
                      <div className="relative mt-3 flex-1 overflow-hidden font-mono text-[12.5px]">
                        <LogLine p={p} i={-1} />
                        {LANES.map((lane, i) => (
                          <LogLine key={lane.branch} p={p} i={i} />
                        ))}
                      </div>
                      <motion.div style={{ opacity: doneGlow, y: doneY }} className="flex items-center justify-between border-t border-line pt-2.5 font-mono text-[11.5px]">
                        <span className="text-emerald-400">✓ 4 merged · all checks green</span>
                        <span>
                          <span className="text-white">+{LANES.reduce((n, l) => n + l.add, 0)}</span>{' '}
                          <span className="text-bad">−{LANES.reduce((n, l) => n + l.del, 0)}</span>
                        </span>
                      </motion.div>
                    </div>
                  </motion.div>
                  {LANES.map((lane, i) => (
                    <FlyCard key={lane.branch} lane={lane} i={i} p={p} L={L} />
                  ))}
                </motion.div>
              </motion.div>

              <motion.div style={{ opacity: finalOpacity, y: finalY }} className="pointer-events-none absolute inset-x-0 bottom-[4%] text-center">
                <p className="mt-2 font-display text-[clamp(1.4rem,3vw,2.3rem)] font-semibold text-white">
                  <span data-rain-collider className="inline-block">
                    Parallel agents, <span className="chrome">one window.</span>
                  </span>
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Soft contact shadow on the floor under a floating card. Static gradient; only transform/opacity move. */
function ContactShadow({
  x,
  y,
  w,
  h,
  opacity,
  offsetY = 0,
}: {
  x: number | MotionValue<number>
  y: number | MotionValue<number>
  w: number
  h: number
  opacity: MotionValue<number>
  offsetY?: number
}) {
  const fallback = useMotionValue(0)
  const mx = typeof x === 'number' ? fallback : x
  const my = typeof y === 'number' ? fallback : y
  const sx = useTransform(mx, (v) => (typeof x === 'number' ? x : v) - w * 0.575)
  const sy = useTransform(my, (v) => (typeof y === 'number' ? y : v) + offsetY - h * 0.5)
  return (
    <motion.div
      aria-hidden="true"
      style={{ x: sx, y: sy, opacity, width: w * 1.15, height: h * 1.1, z: 0 }}
      className="pointer-events-none absolute top-0 left-0 rounded-full bg-[radial-gradient(closest-side,rgba(0,0,0,0.85),rgba(0,0,0,0.35)_55%,transparent)]"
    />
  )
}

function RailButton({
  i,
  active,
  done,
  p,
  onClick,
  label,
}: {
  i: number
  active: boolean
  done: boolean
  p: MotionValue<number>
  onClick: () => void
  label: string
}) {
  const n = BEATS.length
  const fill = useTransform(p, [i / n, (i + 1) / n], [0, 1])
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Step ${i + 1}: ${label}`}
      aria-current={active ? 'step' : undefined}
      className={`group relative flex items-center gap-2 font-mono text-[10.5px] transition-colors md:flex-1 md:flex-col md:items-start ${active ? 'text-white' : done ? 'text-dim' : 'text-faint hover:text-dim'}`}
    >
      <span className="tabular-nums">0{i + 1}</span>
      <span className="relative block h-5 w-[2px] overflow-hidden rounded-full bg-white/10 md:h-[2px] md:w-full">
        <motion.span style={{ scaleY: fill }} className="absolute inset-0 origin-top bg-accent-hi md:hidden" />
        <motion.span style={{ scaleX: fill }} className="absolute inset-0 hidden origin-left bg-accent-hi md:block" />
      </span>
    </button>
  )
}

function BranchCard({
  lane,
  i,
  p,
  L,
  beat,
}: {
  lane: (typeof LANES)[number]
  i: number
  p: MotionValue<number>
  L: Layout
  beat: number
}) {
  const [cx, cy] = L.cards[i]
  const [tx, ty] = L.task1
  const [sx, sy] = L.stack
  const t0 = 0.2 + i * 0.025
  const t1 = t0 + 0.12
  // centre positions through the beats: task -> fanned out -> stacked into the diff
  const x = useTransform(p, [t0, t1, 0.6, 0.67], [tx, cx, cx, sx])
  const y = useTransform(p, [t0, t1, 0.6, 0.67], [ty + 30, cy, cy, sy + i * 6])
  const left = useTransform(x, (v) => v - L.cardW / 2)
  const top = useTransform(y, (v) => v - L.cardH / 2)
  const z = useTransform(p, [t0, t1, 0.38, 0.46, 0.58, 0.66], [20, 46, 46, 74 + (i % 2) * 14, 74, 10 + i * 8])
  const rotateZ = useTransform(p, [t0, t1, 0.6, 0.66], [(i - 1.5) * 16, (i - 1.5) * -2.5, (i - 1.5) * -2.5, 0])
  // cards stand up toward the camera while they work, then lie down to stack
  const rotateX = useTransform(p, [0.38, 0.46, 0.58, 0.66], [0, -26 * L.tilt, -26 * L.tilt, 0])
  const scale = useTransform(p, [t0, t1, 0.6, 0.67], [0.45, 1, 1, 0.86])
  const opacity = useTransform(p, [t0, t0 + 0.04, 0.63, 0.69], [0, 1, 1, 0])
  const shadow = useTransform([opacity, z], ([o, zz]: number[]) => o * Math.max(0.35, 1 - (zz - 40) / 120))

  const end = 0.52 + i * 0.02
  const prog = useTransform(p, [0.4, end], [0, 1])
  const add = useTransform(p, (v) => `+${Math.round(clamp01((v - 0.4) / (end - 0.4)) * lane.add)}`)
  const del = useTransform(p, (v) => `−${Math.round(clamp01((v - 0.4) / (end - 0.4)) * lane.del)}`)
  const l1 = useTransform(p, [0.42 + i * 0.01, 0.45 + i * 0.01], [0, 1])
  const l2 = useTransform(p, [0.48 + i * 0.012, 0.51 + i * 0.012], [0, 1])

  const status = beat < 2 ? 'ready' : beat === 2 ? 'running' : 'done'

  return (
    <>
      <ContactShadow x={x} y={y} w={L.cardW} h={L.cardH} opacity={shadow} />
      <motion.div
        style={{ x: left, y: top, z, rotateZ, rotateX, scale, opacity, width: L.cardW, height: L.cardH }}
        className="story-card absolute top-0 left-0 rounded-[18px] p-3.5 will-change-transform"
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="flex min-w-0 items-center gap-2">
            <AgentGlyph agent={lane.agent} className="size-[18px]" />
            <span className="truncate text-[15px] font-medium text-white">{lane.agent}</span>
          </span>
          <span className={`flex shrink-0 items-center gap-1 font-mono text-[11px] ${status === 'running' ? 'text-accent-hi' : 'text-faint'}`}>
            <span className={`size-1.5 rounded-full ${status === 'running' ? 'bg-accent' : status === 'done' ? 'bg-white' : 'bg-faint'}`} />
            {status}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[12px]">
          <span className="truncate text-faint">{lane.branch}</span>
          <span className="shrink-0 tabular-nums">
            <motion.span className="text-white">{add}</motion.span> <motion.span className="text-bad">{del}</motion.span>
          </span>
        </div>
        <div className="mt-2.5 h-[4px] overflow-hidden rounded-full bg-white/10">
          <motion.div style={{ scaleX: prog }} className="h-full origin-left rounded-full bg-gradient-to-r from-accent to-white" />
        </div>
        <div className="mt-2.5 space-y-1 font-mono text-[11.5px] text-dim">
          <motion.p style={{ opacity: l1 }} className="truncate">
            › {lane.lines[0]}
          </motion.p>
          <motion.p style={{ opacity: l2 }} className="truncate">
            › {lane.lines[1]}
          </motion.p>
        </div>
      </motion.div>
    </>
  )
}

function DiffLine({ line, li, p }: { line: (typeof DIFF)[number]; li: number; p: MotionValue<number> }) {
  const at = 0.65 + li * 0.012
  const opacity = useTransform(p, [at, at + 0.02], [0.15, 1])
  const x = useTransform(p, [at, at + 0.02], [-10, 0])
  const tone =
    line.k === '+'
      ? 'bg-[rgba(169,191,223,0.10)] text-accent-hi'
      : line.k === '-'
        ? 'bg-[rgba(229,143,143,0.08)] text-bad/90 line-through decoration-bad/40'
        : 'text-dim'
  return (
    <motion.div style={{ opacity, x }} className={`flex gap-3 px-4 py-[3px] whitespace-pre ${tone}`}>
      <span className="w-4 shrink-0 text-right text-faint">{li + 1}</span>
      <span className="w-2 shrink-0">{line.k}</span>
      <span className="truncate">{line.t}</span>
    </motion.div>
  )
}

/** The task card's prompt. While step 01 is on screen it types itself, "sends", and starts over. */
function TaskPrompt({ active }: { active: boolean }) {
  const [n, setN] = useState(0)
  const [sent, setSent] = useState(0)

  useEffect(() => {
    if (!active) return
    let count = 0
    let t = 0
    const tick = () => {
      count += 1
      setN(count)
      if (count < TASK.length) {
        t = window.setTimeout(tick, 40 + ((count * 37) % 55))
        return
      }
      t = window.setTimeout(() => {
        setSent((v) => v + 1)
        t = window.setTimeout(() => {
          count = 0
          setN(0)
          t = window.setTimeout(tick, 450)
        }, 2400)
      }, 650)
    }
    t = window.setTimeout(tick, 350)
    return () => window.clearTimeout(t)
  }, [active])

  const text = active ? TASK.slice(0, n) : TASK
  const done = !active || n >= TASK.length

  return (
    <>
      <div className="flex items-center justify-between font-mono text-[11px] text-faint">
        <span>new task · acme-web</span>
        <span className="flex items-center gap-1.5 text-accent-hi">
          <span className="size-1.5 rounded-full bg-accent" />
          main
        </span>
      </div>
      <p className="mt-2 h-[38px] truncate font-display text-[28px] leading-tight font-medium text-white">
        {text}
        <span className={`ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[3px] bg-accent-hi ${done ? 'animate-pulse' : ''}`} />
      </p>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-2 font-mono text-[11px] text-faint">
          <span className="flex -space-x-1.5">
            {LANES.map((l) => (
              <span key={l.agent} className="grid size-[22px] place-items-center rounded-full border border-white/10 bg-[#111214]">
                <AgentGlyph agent={l.agent} className="size-3" />
              </span>
            ))}
          </span>
          4 agents
        </span>
        <span className="relative">
          {sent ? <span key={sent} aria-hidden="true" className="story-send absolute inset-0 rounded-full border border-white/70" /> : null}
          <span
            className={`relative flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] transition-[background-color,color,border-color] duration-300 ${
              done ? 'border-white/40 bg-white text-black' : 'border-white/10 text-faint'
            }`}
          >
            send ↵
          </span>
        </span>
      </div>
    </>
  )
}

/** Scroll points where each worktree card lands in the main card (Claude, Codex, OpenCode, Gemini). */
const LAND = [0.845, 0.88, 0.915, 0.95]
const FLY = 0.05 // how much scroll each card spends in the air
const MAIN_H = 236
// the merge card is drawn at this size; bigger than the other cards so the log reads at a glance
const MAIN_SCALE = 1.32
const ROW = 27

const landed = (v: number, i: number) => clamp01((v - LAND[i]) / 0.012)

/**
 * One line of main's log. New merges land at the top and push the older lines down, so each line's
 * offset is the number of merges that landed after it. i = -1 is the old release commit already on main.
 */
function LogLine({ p, i }: { p: MotionValue<number>; i: number }) {
  const y = useTransform(p, (v) => {
    let n = 0
    for (let j = i + 1; j < LAND.length; j++) n += landed(v, j)
    return n * ROW
  })
  const opacity = useTransform(p, (v) => (i < 0 ? 1 : landed(v, i)))
  const x = useTransform(opacity, [0, 1], [-14, 0])
  if (i < 0) {
    return (
      <motion.div style={{ y }} className="absolute inset-x-0 top-0 flex h-[27px] items-center gap-2.5 text-faint">
        <span className="size-1.5 rounded-full bg-white/25" />
        <span>a41c2e</span>
        <span className="truncate">release 1.8</span>
      </motion.div>
    )
  }
  const lane = LANES[i]
  return (
    <motion.div style={{ y, x, opacity }} className="absolute inset-x-0 top-0 flex h-[27px] items-center gap-2.5">
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: lane.color, boxShadow: `0 0 10px ${lane.color}` }} />
      <span className="text-faint">merge</span>
      <span className="min-w-0 flex-1 truncate text-white">{lane.branch}</span>
      <span className="shrink-0 tabular-nums">
        <span className="text-white">+{lane.add}</span> <span className="text-bad">−{lane.del}</span>
      </span>
    </motion.div>
  )
}

/** A worktree card that lifts off from the edge of the scene, arcs over and drops into the main card. */
function FlyCard({ lane, i, p, L }: { lane: (typeof LANES)[number]; i: number; p: MotionValue<number>; L: Layout }) {
  const t = useTransform(p, [LAND[i] - FLY, LAND[i]], [0, 1])
  const [fx, fy] = L.flyFrom[i]
  const [tx, ty] = [L.mainC[0], L.mainC[1] - 20]
  const w = L.cardW
  const h = 84
  const x = useTransform(t, (v) => fx + (tx - fx) * (1 - Math.pow(1 - v, 2)) - w / 2)
  const y = useTransform(t, (v) => fy + (ty - fy) * v * v - h / 2)
  const z = useTransform(t, (v) => 90 - 60 * v + 110 * Math.sin(Math.PI * v))
  const scale = useTransform(t, (v) => 1 - 0.62 * v * v)
  const rotateZ = useTransform(t, [0, 1], [(i % 2 ? 1 : -1) * (10 + i * 3), 0])
  const opacity = useTransform(t, [0, 0.12, 0.82, 1], [0, 1, 1, 0])
  return (
    <motion.div
      style={{ x, y, z, scale, rotateZ, opacity, width: w, height: h }}
      className="story-card pointer-events-none absolute top-0 left-0 rounded-[18px] px-4 py-3"
      aria-hidden="true"
    >
      <span className="absolute inset-x-4 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${lane.color}, transparent)` }} />
      <div className="flex items-center gap-2">
        <AgentGlyph agent={lane.agent} className="size-[18px]" />
        <span className="truncate text-[14px] font-medium text-white">{lane.agent}</span>
        <span className="ml-auto font-mono text-[11px] text-emerald-400">approved</span>
      </div>
      <div className="mt-2 flex items-center justify-between font-mono text-[11.5px]">
        <span className="truncate text-faint">{lane.branch}</span>
        <span className="shrink-0">
          <span className="text-white">+{lane.add}</span> <span className="text-bad">−{lane.del}</span>
        </span>
      </div>
    </motion.div>
  )
}
