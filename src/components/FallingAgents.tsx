import { motion, useInView } from 'framer-motion'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useReduced } from '../lib/motion'

/**
 * Agent rain. The agent tiles first float in the hero (inside the `[data-rain-home]` band). Once you
 * scroll past that band they drop: the bottom edge of the screen acts as the floor, so they fall with
 * you, land on the "Bring your own agents." headline, and the rest tumble on to the bottom of the
 * section.
 *
 * Every step of the fall is recorded against the floor position, so scrolling back up rewinds it:
 * the tiles fly back up along the exact path they came down, then settle home. Dragging or tapping a
 * tile cuts the recording there and the sim carries on live from that point.
 *
 * A small 2D sim (circles vs. floor, walls, each other and the headline's word boxes) runs in world
 * coordinates of the wrapper and writes transforms directly, so React never re-renders per frame.
 * The loop sleeps when nothing moves and the section is off screen.
 */

type Tile = { name: string; logo: string; glow: string; size: number }

const TILES: Tile[] = [
  { name: 'Claude Code', logo: '/assets/claude-logo.svg', glow: '#d97757', size: 150 },
  { name: 'Codex', logo: '/assets/agents/codex.svg', glow: '#7a8cff', size: 128 },
  { name: 'OpenCode', logo: '/assets/agents/opencode.svg', glow: '#e8ecf3', size: 118 },
  { name: 'Gemini', logo: '/assets/agents/gemini.svg', glow: '#3186ff', size: 116 },
  { name: 'Droid', logo: '/assets/droid-logo.svg', glow: '#f5a35c', size: 104 },
  { name: 'MiniMax', logo: '/assets/minimax.svg', glow: '#e2167e', size: 100 },
  { name: 'GitHub Copilot', logo: '/assets/agents/copilot.svg', glow: '#b48cff', size: 110 },
  { name: 'Antigravity', logo: '/assets/agents/antigravity.svg', glow: '#00b95c', size: 100 },
  { name: 'Cursor', logo: '/assets/agents/cursor.svg', glow: '#e8ecf3', size: 96 },
  { name: 'Vshu', logo: '/assets/vshu-mark.webp', glow: '#a9bfdf', size: 124 },
  { name: 'DeepSeek', logo: '/assets/agents/deepseek.svg', glow: '#4d6bfe', size: 94 },
  { name: 'Pi', logo: '/assets/agents/pi.svg', glow: '#e8ecf3', size: 88 },
  { name: 'Grok', logo: '/assets/agents/grok.svg', glow: '#e8ecf3', size: 98 },
  { name: 'Kimi', logo: '/assets/agents/kimi.svg', glow: '#1783ff', size: 90 },
  { name: 'Qwen Code', logo: '/assets/agents/qwen.svg', glow: '#615ced', size: 104 },
  { name: 'Mistral Vibe', logo: '/assets/agents/mistral.svg', glow: '#fa500f', size: 92 },
  { name: 'Cline', logo: '/assets/agents/cline.svg', glow: '#e8ecf3', size: 86 },
  { name: 'Goose', logo: '/assets/agents/goose.svg', glow: '#e8ecf3', size: 94 },
  { name: 'Amp', logo: '/assets/agents/amp.svg', glow: '#f34e3f', size: 90 },
  { name: 'Kiro', logo: '/assets/agents/kiro.svg', glow: '#9046ff', size: 96 },
]

// a loose, staggered scatter inside the home band (deterministic, so it looks the same every visit)
const jitter = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}
function homeSpot(i: number, n: number, cols: number): [number, number, number] {
  const rows = Math.ceil(n / cols)
  const row = Math.floor(i / cols)
  const col = i % cols
  const fx = (col + 0.5 + (row % 2 ? 0.45 : -0.05) + (jitter(i, 1) - 0.5) * 0.5) / (cols + 0.4)
  const fy = rows > 1 ? (row + (jitter(i, 2) - 0.5) * 0.45) / (rows - 1) : 0.5
  return [Math.min(1, Math.max(0, fx)), Math.min(1, Math.max(0, fy)), (jitter(i, 3) - 0.5) * 0.5]
}

const WORDS = [
  ['Bring', 'your'],
  ['own', 'agents.'],
]

type Body = { x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; hx: number; hy: number; ha: number }
type Box = { l: number; t: number; r: number; b: number }
type Frame = { f: number; s: Float32Array }

const GRAVITY = 2600 // px/s²
const RESTITUTION = 0.36
const FRICTION = 0.988
const STRIDE = 6 // x, y, a, vx, vy, va per tile in a recorded frame

export function AgentRain({ children, after }: { children: ReactNode; after?: ReactNode }) {
  const reduced = useReduced()
  const worldRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([])
  const bumpRefs = useRef<(HTMLSpanElement | null)[]>([])
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([])
  const cardRefs = useRef<(HTMLSpanElement | null)[]>([])
  const hop = useRef<(i: number) => void>(() => {})
  const suppressClick = useRef(false)
  const headRef = useRef<HTMLHeadingElement>(null)
  const headIn = useInView(headRef, { once: true, amount: 0.3 })
  const [entered, setEntered] = useState(false)

  // cursor parallax for the tiles at home: one pair of CSS vars on the layer, written at most once a frame
  useEffect(() => {
    const layer = layerRef.current
    if (!layer || reduced || !window.matchMedia('(pointer: fine)').matches) return
    let raf = 0
    let mx = 0
    let my = 0
    const apply = () => {
      raf = 0
      layer.style.setProperty('--px', mx.toFixed(3))
      layer.style.setProperty('--py', my.toFixed(3))
    }
    const onMove = (e: PointerEvent) => {
      if (layer.dataset.mode !== 'home' || window.scrollY > window.innerHeight * 1.6) return
      mx = (e.clientX / window.innerWidth - 0.5) * -2
      my = (e.clientY / window.innerHeight - 0.5) * -2
      if (!raf) raf = requestAnimationFrame(apply)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [reduced])

  useEffect(() => {
    const world = worldRef.current
    const layer = layerRef.current
    if (!world || !layer) return

    const n = TILES.length
    const bodies: Body[] = TILES.map((t) => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, r: t.size / 2, hx: 0, hy: 0, ha: 0 }))
    let boxes: Box[] = []
    // text further down (the how-it-works titles) that moves with its pinned scene: re-read every frame
    let dyn: Box[] = []
    let pageTop = 0
    let worldLeft = 0
    let W = 1
    let H = 1
    let homeMid = 0
    let placed = false

    const measure = () => {
      const wr = world.getBoundingClientRect()
      pageTop = wr.top + scrollY
      worldLeft = wr.left
      W = wr.width
      H = wr.height
      const home = world.querySelector<HTMLElement>('[data-rain-home]')
      const hr = home ? home.getBoundingClientRect() : { left: wr.left, top: wr.top, width: wr.width, height: 300 }
      const hl = hr.left - wr.left
      const ht = hr.top - wr.top
      homeMid = ht + hr.height * 0.5
      bodies.forEach((b, i) => {
        const el = tileRefs.current[i]
        b.r = el ? el.offsetWidth / 2 : b.r
      })
      const avg = bodies.reduce((sum, b) => sum + b.r * 2, 0) / n
      const cols = Math.max(4, Math.min(8, Math.round(hr.width / (avg * 1.55))))
      bodies.forEach((b, i) => {
        const [fx, fy, fa] = homeSpot(i, n, cols)
        b.hx = Math.min(W - b.r, Math.max(b.r, hl + fx * hr.width))
        b.hy = ht + b.r + fy * Math.max(0, hr.height - b.r * 2)
        b.ha = fa
      })
      // word boxes, trimmed a little so the tiles nestle onto the letters
      boxes = wordRefs.current.flatMap((w) => {
        if (!w) return []
        const r = w.getBoundingClientRect()
        const padY = r.height * 0.18
        return [{ l: r.left - wr.left + 4, t: r.top - wr.top + padY, r: r.right - wr.left - 4, b: r.bottom - wr.top - padY * 0.5 }]
      })
      if (!placed) {
        placed = true
        for (const b of bodies) {
          b.x = b.hx
          b.y = b.hy
          b.a = b.ha
        }
      }
    }

    // squash & stretch from how fast each tile is actually moving on screen (works for the live sim and the
    // rewind alike, since it is measured from the drawn positions rather than the sim's velocities)
    let active = false
    let rewinding = false
    const stretch = new Float32Array(n)
    const render = () => {
      for (let i = 0; i < n; i++) {
        const b = bodies[i]
        const el = tileRefs.current[i]
        // only stretch along a real fall (sim velocity, so a tile riding the floor down the page stays square)
        const target = rewinding || !active ? 0 : Math.min(0.12, Math.max(0, b.vy - Math.abs(b.vx) * 0.3 - 500) / 9000)
        stretch[i] += (target - stretch[i]) * 0.35
        const st = stretch[i] < 0.004 ? 0 : stretch[i]
        if (el)
          el.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0)${
            st ? ` scale(${(1 - st * 0.55).toFixed(3)}, ${(1 + st).toFixed(3)})` : ''
          } rotate(${b.a.toFixed(3)}rad)`
      }
    }

    measure()
    render()

    // tiles pop in the first time the hero band shows up
    let popped = false
    const pop = () => {
      if (popped) return
      popped = true
      layer.style.opacity = '1'
      if (reduced) return
      cardRefs.current.forEach((c, i) => {
        c?.animate(
          [
            { transform: 'scale(0.2) rotate(-40deg)', opacity: 0 },
            { transform: 'scale(1) rotate(0deg)', opacity: 1 },
          ],
          { duration: 900, delay: 80 + i * 70, easing: 'cubic-bezier(0.2, 1.5, 0.4, 1)', fill: 'backwards' },
        )
      })
    }

    if (reduced) {
      pop()
      const ro = new ResizeObserver(() => {
        placed = false
        measure()
        render()
      })
      ro.observe(world)
      return () => ro.disconnect()
    }

    // little squash on a tile, and a dip on a headline word, when something lands hard
    const lastBump = new Float64Array(n + WORDS.flat().length)
    const bumpTile = (i: number, speed: number) => {
      const now = performance.now()
      if (now - lastBump[i] < 220) return
      lastBump[i] = now
      const s = Math.min(1, speed / 2200)
      cardRefs.current[i]?.animate(
        [{ transform: 'scale(1, 1)' }, { transform: `scale(${1 + 0.1 * s}, ${1 - 0.14 * s})` }, { transform: 'scale(1, 1)' }],
        { duration: 340, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
    }
    const bumpWord = (k: number, speed: number) => {
      const now = performance.now()
      if (now - lastBump[n + k] < 160) return
      lastBump[n + k] = now
      const s = Math.min(1, speed / 2000)
      bumpRefs.current[k]?.animate(
        [{ transform: 'translateY(0)' }, { transform: `translateY(${(0.02 + 0.05 * s).toFixed(3)}em)` }, { transform: 'translateY(0)' }],
        { duration: 420, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' },
      )
    }

    let raf = 0
    let last = 0
    let visible = false
    // the recording: one frame of every tile's state per few px of floor travel, ascending by floor
    let tape: Frame[] = []
    const drag = { i: -1, x: 0, y: 0, px: 0, py: 0, sx: 0, sy: 0, moved: false, id: -1 }

    const snapshot = (f: number): Frame => {
      const s = new Float32Array(n * STRIDE)
      bodies.forEach((b, i) => s.set([b.x, b.y, b.a, b.vx, b.vy, b.va], i * STRIDE))
      return { f, s }
    }
    const restore = (fr: Frame) => {
      bodies.forEach((b, i) => {
        const o = i * STRIDE
        b.x = fr.s[o]
        b.y = fr.s[o + 1]
        b.a = fr.s[o + 2]
        b.vx = fr.s[o + 3]
        b.vy = fr.s[o + 4]
        b.va = fr.s[o + 5]
      })
    }
    // cut the tape at the current floor so the sim can continue live from here
    const cutTape = (floor: number) => {
      tape = tape.filter((fr) => fr.f <= floor)
      rewinding = false
    }

    // per-tile release time, so the drop ripples through the pile
    const hold = new Float64Array(n)
    const setMode = (next: boolean) => {
      if (next === active) return
      active = next
      layer.dataset.mode = active ? 'fall' : 'home'
      tape = []
      rewinding = false
      if (active) {
        // let go one by one (the lowest first) with a small hop, so they peel off rather than drop in lockstep
        const now = performance.now()
        const order = bodies.map((b, i) => [b.y + Math.random() * 60, i] as const).sort((p, q) => q[0] - p[0])
        order.forEach(([, i], rank) => {
          const b = bodies[i]
          hold[i] = now + rank * 28 + Math.random() * 40
          b.vx += (Math.random() - 0.5) * 220
          b.vy += -260 - Math.random() * 240
          b.va += (Math.random() - 0.5) * 2.4
        })
      }
    }

    const restOn = new Uint8Array(n)
    // restitution that fades out for slow impacts
    const bounce = (speed: number) => RESTITUTION * Math.max(0, Math.min(1, (speed - 160) / 1300))
    const step = (dt: number, floor: number) => {
      let energy = 0
      for (let i = 0; i < n; i++) {
        const b = bodies[i]
        if (drag.i === i) {
          const nx = b.x + (drag.x - b.x) * 0.45
          const ny = b.y + (drag.y - b.y) * 0.45
          b.vx = (nx - b.x) / dt
          b.vy = (ny - b.y) / dt
          b.x = nx
          b.y = ny
          b.va *= 0.9
          b.a += b.va * dt
          energy += 1000
          continue
        }

        if (!active || performance.now() < hold[i]) {
          // spring home (slightly underdamped so it settles with a little give)
          const k = 55
          const c = 11
          b.vx += ((b.hx - b.x) * k - b.vx * c) * dt
          b.vy += ((b.hy - b.y) * k - b.vy * c) * dt
          const da = Math.atan2(Math.sin(b.ha - b.a), Math.cos(b.ha - b.a))
          b.va += (da * 40 - b.va * 9) * dt
          b.x += b.vx * dt
          b.y += b.vy * dt
          b.a += b.va * dt
          energy += Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.va) * 30 + Math.abs(b.hx - b.x) + Math.abs(b.hy - b.y)
          continue
        }

        b.vy += GRAVITY * dt
        // air drag: a soft terminal speed, so long drops stay readable instead of streaking
        if (b.vy > 2300) b.vy += (2300 - b.vy) * Math.min(1, dt * 8)
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.a += b.va * dt
        b.vx *= FRICTION
        // tiles are squares, not wheels: spin dies off quickly
        b.va *= 0.965
        // a little air: tiles lean into their sideways drift as they fall
        if (b.vy > 200) b.va += (b.vx / 900 - b.va * 0.08) * dt * 6
        let contact = restOn[i] === 1
        let onSurface = false
        restOn[i] = 0

        // the floor is the bottom of the screen (and, at the very end, the bottom of the section)
        if (b.y > floor - b.r) {
          b.y = floor - b.r
          if (b.vy > 0) {
            if (b.vy > 700) bumpTile(i, b.vy)
            // hard landings bounce, soft ones just settle (no endless micro-hops)
            b.vy = -b.vy * bounce(b.vy)
          }
          b.vx *= 0.86
          contact = true
          onSurface = true
        }
        if (b.x < b.r) {
          b.x = b.r
          b.vx = Math.abs(b.vx) * RESTITUTION
        } else if (b.x > W - b.r) {
          b.x = W - b.r
          b.vx = -Math.abs(b.vx) * RESTITUTION
        }

        // headline word boxes (circle vs. rectangle)
        const all = dyn.length ? boxes.concat(dyn) : boxes
        all.forEach((box, k) => {
          const cx = Math.max(box.l, Math.min(b.x, box.r))
          const cy = Math.max(box.t, Math.min(b.y, box.b))
          const dx = b.x - cx
          const dy = b.y - cy
          const d2 = dx * dx + dy * dy
          if (d2 >= b.r * b.r) return
          const d = Math.sqrt(d2) || 0.0001
          const nx = d2 > 0 ? dx / d : 0
          const ny = d2 > 0 ? dy / d : -1
          const push = b.r - d
          b.x += nx * push
          b.y += ny * push
          contact = true
          if (ny < -0.45) onSurface = true
          const vn = b.vx * nx + b.vy * ny
          if (vn < 0) {
            if (vn < -600) {
              bumpTile(i, -vn)
              if (k < boxes.length) bumpWord(k, -vn)
            }
            const e = bounce(-vn)
            b.vx -= (1 + e) * vn * nx
            b.vy -= (1 + e) * vn * ny
            // friction along the surface, plus a little spin from glancing hits on the letter edges
            const tx = -ny
            const ty = nx
            const vt = b.vx * tx + b.vy * ty
            b.vx -= vt * tx * 0.05
            b.vy -= vt * ty * 0.05
            b.va += (vt / b.r) * 0.05
          }
        })

        // resting on something: ease toward the nearest flat side instead of rolling
        if (contact) {
          const flat = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2)
          b.va = b.va * 0.8 + (flat - b.a) * 84 * dt
          // at rest: kill the last bit of creep
          // (only on real ground: a tile perched on another tile should be free to spill off)
          if (onSurface && Math.abs(b.vx) < 18 && Math.abs(b.vy) < 60) b.vx *= 0.5
        }
        b.va = Math.max(-3, Math.min(3, b.va))
      }

      // tile vs. tile (only while falling)
      if (active) {
        for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < n; i++) {
          const a = bodies[i]
          for (let j = i + 1; j < n; j++) {
            const b = bodies[j]
            const dx = b.x - a.x
            const dy = b.y - a.y
            const min = (a.r + b.r) * 0.95
            const d2 = dx * dx + dy * dy
            if (d2 >= min * min || d2 < 0.0001) continue
            const d = Math.sqrt(d2)
            const nx = dx / d
            const ny = dy / d
            const push = (min - d) / 2
            const aw = drag.i === i ? 0 : 1
            const bw = drag.i === j ? 0 : 1
            a.x -= nx * push * aw * (bw ? 1 : 2)
            a.y -= ny * push * aw * (bw ? 1 : 2)
            b.x += nx * push * bw * (aw ? 1 : 2)
            b.y += ny * push * bw * (aw ? 1 : 2)
            // whichever is on top is resting on the other
            if (ny > 0.45) restOn[i] = 1
            else if (ny < -0.45) restOn[j] = 1
            // a tile perched off-centre on another one tips over the edge, so piles spill down
            // instead of stacking like bricks (only on the first pass, scaled by how far off-centre)
            if (pass === 0 && Math.abs(ny) > 0.45 && Math.abs(nx) > 0.14) {
              const top = ny > 0 ? a : b
              const topW = ny > 0 ? aw : bw
              const side = (top === a ? -nx : nx) > 0 ? 1 : -1
              top.vx += side * Math.min(1, Math.abs(nx) * 2.2) * 900 * dt * topW
            }
            const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
            if (rv < 0) {
              if (rv < -900 && pass === 0) {
                bumpTile(i, -rv)
                bumpTile(j, -rv)
              }
              const imp = -(1 + bounce(-rv) * 0.8) * rv * 0.5
              a.vx -= imp * nx * aw
              a.vy -= imp * ny * aw
              b.vx += imp * nx * bw
              b.vy += imp * ny * bw
              const tang = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx
              // tiles grip each other a little, so a stack does not slide apart like marbles
              const f = tang * 0.035
              a.vx += -ny * f * aw
              a.vy += nx * f * aw
              b.vx -= -ny * f * bw
              b.vy -= nx * f * bw
              a.va -= (tang / a.r) * 0.02
              b.va += (tang / b.r) * 0.02
            }
          }
        }
        // gravity re-adds a few px/s to resting tiles every step, so only count real motion; lets the loop sleep
        for (const b of bodies) energy += Math.max(0, Math.hypot(b.vx, b.vy) - 45) + Math.max(0, Math.abs(b.va) - 0.25) * 30
      }
      return energy
    }

    // play the tape back to the given floor (linear between the two nearest recorded frames)
    const rewindTo = (floor: number, dt: number) => {
      let lo = 0
      let hi = tape.length - 1
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (tape[mid].f <= floor) lo = mid
        else hi = mid
      }
      const A = tape[lo]
      const B = tape[hi]
      const t = B.f > A.f ? Math.max(0, Math.min(1, (floor - A.f) / (B.f - A.f))) : 0
      // chase the recorded path with a spring, so going back up has weight: tiles lag a touch, lift off,
      // overshoot slightly and settle, instead of sliding along a rail
      const K = 380
      const C = 39
      let moving = 0
      bodies.forEach((b, i) => {
        const o = i * STRIDE
        const tx = A.s[o] + (B.s[o] - A.s[o]) * t
        const ty = A.s[o + 1] + (B.s[o + 1] - A.s[o + 1]) * t
        const ta = A.s[o + 2] + (B.s[o + 2] - A.s[o + 2]) * t
        // a tile that falls far behind (very fast scroll) is pulled harder so it never gets lost
        const far = Math.min(3, 1 + Math.hypot(tx - b.x, ty - b.y) / 600)
        b.vx += ((tx - b.x) * K * far - b.vx * C) * dt
        b.vy += ((ty - b.y) * K * far - b.vy * C) * dt
        b.va += ((ta - b.a) * K * 0.6 - b.va * C * 0.8) * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.a += b.va * dt
        moving += Math.abs(tx - b.x) + Math.abs(ty - b.y) + Math.abs(b.vx) * 0.02 + Math.abs(b.vy) * 0.02
      })
      return moving
    }

    // read the moving text colliders; a tile resting on one rides along with it (pinned text moves in world
    // space as the page scrolls), the same way the pile rides the floor
    const readDyn = () => {
      const els = world.querySelectorAll<HTMLElement>('[data-rain-collider]')
      const vh = window.innerHeight
      const next: Box[] = []
      els.forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.bottom < -50 || r.top > vh + 50 || r.width < 4) return
        if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return
        const padY = r.height * 0.16
        next.push({ l: r.left - worldLeft + 2, t: r.top + scrollY - pageTop + padY, r: r.right - worldLeft - 2, b: r.bottom + scrollY - pageTop - padY * 0.5 })
      })
      if (!rewinding && drag.i < 0) {
        // carry: match each new box to an old one at the same x and move what was sitting on it
        for (const nb of next) {
          const ob = dyn.find((o) => Math.abs(o.l - nb.l) < 3 && Math.abs(o.r - nb.r) < 3)
          if (!ob) continue
          const d = nb.t - ob.t
          if (Math.abs(d) < 0.01 || Math.abs(d) > 400) continue
          for (const b of bodies) {
            if (b.x > ob.l - b.r * 0.6 && b.x < ob.r + b.r * 0.6 && Math.abs(b.y + b.r - ob.t) < 10) b.y += d
          }
        }
      }
      dyn = next
    }

    let lastFloor = 0
    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.033, last ? (now - last) / 1000 : 1 / 60)
      last = now
      const vh = window.innerHeight
      const s = scrollY - pageTop
      // drop once the home band's middle passes ~40% of the screen; go home a bit earlier on the way up
      setMode(active ? s + vh * 0.42 > homeMid - 60 : s + vh * 0.42 > homeMid)
      const floor = Math.min(s + vh - 6, H - 6)

      let keepGoing = drag.i >= 0
      const head = tape[tape.length - 1]
      if (active && drag.i < 0 && head && tape.length > 1 && floor < head.f - 1) {
        // scrolled back up: rewind
        rewinding = true
        keepGoing = rewindTo(floor, dt) > 0.5 || keepGoing
      } else {
        if (active && rewinding && head) {
          // caught up with the end of the tape: pick the live sim up exactly where it left off
          restore(head)
          rewinding = false
        }
        if (active) readDyn()
        // scrolling down moves the floor down; the pile resting on it rides along with it instead of
        // dropping a few px and bouncing on every scroll tick
        const df = floor - lastFloor
        if (active && drag.i < 0 && df > 0 && df < 600) {
          for (const b of bodies) {
            if (b.y + b.r < lastFloor - b.r * 3.2 || Math.abs(b.vy) > 400) continue
            // tiles sitting on the headline stay on it
            const onWord = boxes.concat(dyn).some((box) => b.x > box.l - b.r && b.x < box.r + b.r && b.y < box.b && b.y + b.r > box.t - 8)
            if (!onWord) b.y += df
          }
        }
        lastFloor = floor
        const sub = 4
        let energy = 0
        for (let k = 0; k < sub; k++) energy = step(dt / sub, floor)
        keepGoing = keepGoing || energy > 30
        if (active && drag.i < 0) {
          // record: a new frame every few px of floor travel; at the head, keep the last frame fresh
          if (!head || floor > head.f + 4) tape.push(snapshot(floor))
          else if (floor >= head.f) tape[tape.length - 1] = snapshot(head.f)
        }
      }
      render()
      if (visible && keepGoing) raf = requestAnimationFrame(frame)
    }

    const start = () => {
      if (!raf && visible) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }

    const currentFloor = () => Math.min(scrollY - pageTop + window.innerHeight - 6, H - 6)

    hop.current = (i: number) => {
      const b = bodies[i]
      if (!b) return
      if (active) cutTape(currentFloor())
      b.vy = -1000 - Math.random() * 450
      b.vx += (Math.random() - 0.5) * 600
      b.va += (Math.random() - 0.5) * 7
      bumpTile(i, 1600)
      const el = tileRefs.current[i]
      if (el) {
        el.dataset.show = 'on'
        window.setTimeout(() => {
          delete el.dataset.show
        }, 1400)
      }
      start()
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) {
        measure()
        start()
      }
    })
    io.observe(world)

    const homeEl = world.querySelector<HTMLElement>('[data-rain-home]')
    const popIo = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          pop()
          popIo.disconnect()
        }
      },
      { threshold: 0.25 },
    )
    if (homeEl) popIo.observe(homeEl)
    else pop()

    const ro = new ResizeObserver(() => {
      measure()
      tape = []
      start()
    })
    ro.observe(world)

    let lastScroll = 0
    // ambient life: every so often a random tile that is on screen gives a small hop and squash. It is
    // purely visual (added on top of whatever the card is doing) so the sim and its recording are untouched.
    const lifeTimer = window.setInterval(() => {
      if (!visible || document.hidden || drag.i >= 0 || performance.now() - lastScroll < 500) return
      const top = scrollY - pageTop
      const vh = window.innerHeight
      const onScreen = bodies.map((b, i) => (b.y > top + 40 && b.y < top + vh - 20 ? i : -1)).filter((i) => i >= 0)
      if (!onScreen.length) return
      const i = onScreen[Math.floor(Math.random() * onScreen.length)]
      const h = 6 + Math.random() * 8
      const tilt = (Math.random() - 0.5) * 6
      cardRefs.current[i]?.animate(
        [
          { transform: 'translateY(0) scale(1, 1) rotate(0deg)' },
          { transform: 'translateY(0) scale(1.08, 0.9) rotate(0deg)', offset: 0.14 },
          { transform: `translateY(-${h.toFixed(0)}px) scale(0.95, 1.06) rotate(${tilt.toFixed(1)}deg)`, offset: 0.46 },
          { transform: 'translateY(0) scale(1.06, 0.93) rotate(0deg)', offset: 0.78 },
          { transform: 'translateY(0) scale(1, 1) rotate(0deg)' },
        ],
        { duration: 760, easing: 'ease-in-out', composite: 'add' },
      )
    }, 2400)

    const onScroll = () => {
      lastScroll = performance.now()
      start()
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    // drag and throw with a mouse or pen; touch keeps scrolling and gets tap-to-hop via click
    const onDown = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]')
      if (!el || e.pointerType === 'touch' || e.button !== 0) return
      const i = Number(el.dataset.tile)
      const b = bodies[i]
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      if (active) cutTape(currentFloor())
      const x = e.clientX - worldLeft
      const y = e.clientY + scrollY - pageTop
      Object.assign(drag, { i, id: e.pointerId, x: b.x, y: b.y, px: x, py: y, sx: e.clientX, sy: e.clientY, moved: false })
      start()
    }
    const onMove = (e: PointerEvent) => {
      if (drag.i < 0 || e.pointerId !== drag.id) return
      const x = e.clientX - worldLeft
      const y = e.clientY + scrollY - pageTop
      drag.x += x - drag.px
      drag.y += y - drag.py
      drag.px = x
      drag.py = y
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true
    }
    const onUp = (e: PointerEvent) => {
      if (drag.i < 0 || e.pointerId !== drag.id) return
      const b = bodies[drag.i]
      b.vx = Math.max(-3200, Math.min(3200, b.vx))
      b.vy = Math.max(-3200, Math.min(3200, b.vy))
      suppressClick.current = drag.moved
      drag.i = -1
      start()
    }
    layer.addEventListener('pointerdown', onDown)
    layer.addEventListener('pointermove', onMove)
    layer.addEventListener('pointerup', onUp)
    layer.addEventListener('pointercancel', onUp)

    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(lifeTimer)
      io.disconnect()
      popIo.disconnect()
      ro.disconnect()
      window.removeEventListener('scroll', onScroll)
      layer.removeEventListener('pointerdown', onDown)
      layer.removeEventListener('pointermove', onMove)
      layer.removeEventListener('pointerup', onUp)
      layer.removeEventListener('pointercancel', onUp)
      hop.current = () => {}
    }
  }, [reduced])

  const ease = [0.16, 1, 0.3, 1] as const
  const show = reduced || headIn

  return (
    <div ref={worldRef} className="relative">
      {children}

      <section id="bring-your-own" aria-label="Bring your own agents" className="relative pt-[30svh] pb-[18svh] sm:pt-[36svh] sm:pb-[22svh]">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-10">
          <h2
            ref={headRef}
            className="font-display text-[clamp(3.6rem,13vw,12.5rem)] leading-[0.86] font-semibold tracking-[-0.045em] text-white"
          >
            {WORDS.map((line, li) => (
              <span key={li} className={`block ${li === 1 ? 'pl-[14vw]' : 'sm:pl-[3vw]'}`}>
                {line.map((w, wi) => {
                  const k = li * 2 + wi
                  return (
                    <span
                      key={w}
                      // the wrapper never moves, so its box is a stable collider while the word animates
                      ref={(el: HTMLSpanElement | null) => {
                        wordRefs.current[k] = el
                      }}
                      className={`inline-block pb-[0.08em] align-bottom ${entered ? '' : 'overflow-hidden'}`}
                    >
                      <span
                        ref={(el: HTMLSpanElement | null) => {
                          bumpRefs.current[k] = el
                        }}
                        className="inline-block"
                      >
                        {w.split('').map((ch, ci) => (
                          <motion.span
                            key={ci}
                            // the outer span is the hover target and never moves on hover, so the letter can lift
                            // without sliding out from under the cursor (which made it jitter up and down)
                            className="group/ch inline-block"
                            initial={reduced ? undefined : { y: '110%', rotate: 12 }}
                            animate={show ? { y: '0%', rotate: 0 } : undefined}
                            transition={{ duration: 1, delay: li * 0.22 + wi * 0.12 + ci * 0.035, ease }}
                            onAnimationComplete={k === 3 && ci === w.length - 1 ? () => setEntered(true) : undefined}
                          >
                            <span
                              className={`inline-block transition-[translate] duration-300 ease-[cubic-bezier(0.2,1.4,0.4,1)] group-hover/ch:-translate-y-[0.07em] ${w === 'agents.' ? 'chrome' : ''}`}
                            >
                              {ch}
                            </span>
                          </motion.span>
                        ))}
                        {wi === 0 ? '\u00a0' : ''}
                      </span>
                    </span>
                  )
                })}
              </span>
            ))}
          </h2>
          <motion.p
            initial={reduced ? undefined : { opacity: 0, y: 18 }}
            animate={show ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.9, delay: 0.7, ease }}
            data-rain-collider
            className="mt-8 ml-auto max-w-md text-[15px] leading-relaxed text-dim sm:mt-10 sm:mr-[6vw] sm:text-base"
          >
            Claude Code, Codex, OpenCode, Gemini and 35+ more run on the plans you already pay for. Vshu adds no markup.
          </motion.p>
        </div>

      </section>

      {/* whatever comes next (the how-it-works story) is part of the fall too: the tiles ride the bottom of
          the screen all the way through it and only pile up on the floor below it */}
      {after}
      <div aria-hidden="true" className="relative h-[34svh] sm:h-[40svh]">
        {/* the floor the pile ends up on: a lit horizon line with a soft glow above it */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-56">
            <div className="absolute inset-x-0 bottom-0 h-full bg-[radial-gradient(55%_100%_at_50%_100%,rgba(169,191,223,0.13),transparent_70%)]" />
            <div className="absolute inset-x-[6%] bottom-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-px overflow-hidden">
              <div className="floor-run h-px w-[30vw] bg-gradient-to-r from-transparent via-white to-transparent" />
            </div>
          </div>
      </div>

      {/* the tiles live in one layer over the hero and this section */}
      <div
        ref={layerRef}
        data-mode="home"
        style={{ opacity: 0 }}
        className="rain-layer pointer-events-none absolute inset-0 z-20 overflow-hidden"
      >
        {TILES.map((t, i) => (
          <button
            key={t.name}
            type="button"
            data-tile={i}
            ref={(el) => {
              tileRefs.current[i] = el
            }}
            aria-label={`${t.name}: give it a nudge`}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false
                return
              }
              hop.current(i)
            }}
            style={{ width: `calc(${t.size}px * var(--tile-scale, 1))`, height: `calc(${t.size}px * var(--tile-scale, 1))` }}
            className="group pointer-events-auto absolute top-0 left-0 cursor-grab touch-pan-y outline-none select-none will-change-transform active:cursor-grabbing [--tile-scale:0.5] sm:[--tile-scale:0.78] lg:[--tile-scale:0.95]"
          >
            <span
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              style={
                {
                  animationDelay: `${-i * 0.7}s`,
                  '--dur': `${4.8 + (i % 5) * 0.55}s`,
                  '--d': `${Math.round((t.size / 150) * 16)}`,
                  '--idle-tilt': `${i % 2 ? -1.8 : 1.8}deg`,
                } as CSSProperties
              }
              className="rain-card relative block size-full"
            >
              <span
                className="relative grid size-full place-items-center overflow-hidden rounded-[28%] border border-white/10 bg-[linear-gradient(160deg,#1d1e23,#0b0b0d_70%)] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.14)] transition-[transform,border-color] duration-300 ease-[cubic-bezier(0.2,1.4,0.4,1)] group-hover:scale-[1.07] group-hover:border-white/25 group-focus-visible:border-white/60"
              >
                {/* brand-coloured light behind the mark, brighter on hover */}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: `radial-gradient(circle at 50% 42%, ${t.glow}40 0%, transparent 62%)` }}
                />
                <img src={t.logo} alt="" draggable={false} className="pointer-events-none relative size-[50%] object-contain" />
              </span>
            </span>
            <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 translate-y-1 rounded-full bg-white px-2.5 py-1 font-mono text-[11px] whitespace-nowrap text-black opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-data-[show=on]:translate-y-0 group-data-[show=on]:opacity-100">
              {t.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
