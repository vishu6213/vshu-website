import { useEffect, useRef } from 'react'
import { useInView, useReduced } from '../lib/motion'

interface Orbit {
  rx: number
  ry: number
  tilt: number
}

const ORBITS: Orbit[] = [
  { rx: 47, ry: 13, tilt: -13 },
  { rx: 40, ry: 10, tilt: 21 },
  { rx: 31, ry: 27, tilt: 64 },
]

const SATELLITES = [
  { label: 'claude', orbit: 0, phase: 0.4, speed: 0.34, color: '232,149,107' },
  { label: 'codex', orbit: 0, phase: 3.6, speed: 0.34, color: '169,191,223' },
  { label: 'opencode', orbit: 1, phase: 1.9, speed: -0.27, color: '236,236,238' },
  { label: 'antigravity', orbit: 1, phase: 5.0, speed: -0.27, color: '219,229,244' },
  { label: 'gemini', orbit: 2, phase: 2.6, speed: 0.22, color: '169,191,223' },
]

const TRAIL = 34
const DUST = 170

const rad = (deg: number) => (deg * Math.PI) / 180

function point(o: Orbit, theta: number) {
  const c = Math.cos(rad(o.tilt))
  const s = Math.sin(rad(o.tilt))
  const ex = o.rx * Math.cos(theta)
  const ey = o.ry * Math.sin(theta)
  return { x: ex * c - ey * s, y: ex * s + ey * c, depth: Math.sin(theta) }
}

/** Lower (front) half of a tilted ellipse, drawn over the mark. */
function frontArc(o: Orbit) {
  const a = point(o, 0)
  const b = point(o, Math.PI)
  return `M ${50 + a.x} ${50 + a.y} A ${o.rx} ${o.ry} ${o.tilt} 0 1 ${50 + b.x} ${50 + b.y}`
}

// Deterministic pseudo-random so the dust field is the same on every load.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}
const rand = rng(7)
const DUST_FIELD = Array.from({ length: DUST }, () => {
  const rx = 18 + rand() * 34
  return {
    orbit: { rx, ry: rx * (0.18 + rand() * 0.2), tilt: -20 + rand() * 45 },
    phase: rand() * Math.PI * 2,
    speed: (0.03 + rand() * 0.09) * (rand() > 0.5 ? 1 : -1),
    size: 0.35 + rand() * 0.9,
    twinkle: rand() * Math.PI * 2,
  }
})

interface Pulse {
  sat: number
  born: number
}
interface Wave {
  born: number
}

/**
 * The chrome V with agents orbiting it. A single rAF loop moves the satellites, draws their comet
 * trails, an orbiting dust field and the "work handed to Vshu" pulses on two canvases (behind and
 * in front of the mark), and tilts the mark toward the pointer. It stops when the hero is off screen.
 */
export function OrbitMark() {
  const rootRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLCanvasElement>(null)
  const frontRef = useRef<HTMLCanvasElement>(null)
  const satRefs = useRef<(HTMLDivElement | null)[]>([])
  const inView = useInView(rootRef)
  const reduced = useReduced()

  useEffect(() => {
    const root = rootRef.current
    const back = backRef.current?.getContext('2d')
    const front = frontRef.current?.getContext('2d')
    if (!root || !back || !front) return

    let size = 0
    const resize = () => {
      size = root.clientWidth
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      for (const c of [backRef.current, frontRef.current]) {
        if (!c) continue
        c.width = size * dpr
        c.height = size * dpr
        c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(root)

    const trails: { x: number; y: number; d: number }[][] = SATELLITES.map(() => [])
    const pulses: Pulse[] = []
    const waves: Wave[] = []
    let nextPulse = 0.8
    let pulseIndex = 0
    let flash = 0

    // percent coordinates (centre 0,0) -> canvas px
    const px = (v: number) => size / 2 + (v * size) / 100

    const draw = (time: number, tiltX: number, tiltY: number) => {
      back.clearRect(0, 0, size, size)
      front.clearRect(0, 0, size, size)

      // Dust field.
      for (const p of DUST_FIELD) {
        const q = point(p.orbit, p.phase + time * p.speed)
        const d = (q.depth + 1) / 2
        const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + p.twinkle)
        const ctx = q.depth > 0 ? front : back
        ctx.globalAlpha = (0.12 + d * 0.5) * tw
        ctx.fillStyle = '#dbe5f4'
        ctx.beginPath()
        ctx.arc(px(q.x), px(q.y), p.size * (0.6 + d * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }

      // Satellites and their comet trails.
      const positions = SATELLITES.map((sat, i) => {
        const p = point(ORBITS[sat.orbit], sat.phase + time * sat.speed)
        const d = (p.depth + 1) / 2
        const trail = trails[i]
        trail.unshift({ x: p.x, y: p.y, d: p.depth })
        if (trail.length > TRAIL) trail.pop()
        for (let k = 1; k < trail.length; k++) {
          const a = trail[k - 1]
          const b = trail[k]
          const ctx = a.d > 0 ? front : back
          ctx.globalAlpha = (1 - k / trail.length) * (0.25 + ((a.d + 1) / 2) * 0.55)
          ctx.strokeStyle = `rgb(${sat.color})`
          ctx.lineWidth = 2.2 * (1 - k / trail.length) + 0.3
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(px(a.x), px(a.y))
          ctx.lineTo(px(b.x), px(b.y))
          ctx.stroke()
        }
        const el = satRefs.current[i]
        if (el) {
          el.style.transform = `translate3d(${(p.x * size) / 100}px, ${(p.y * size) / 100}px, 0) scale(${0.75 + d * 0.45})`
          el.style.opacity = String(0.3 + d * 0.7)
          el.style.zIndex = p.depth > 0 ? '30' : '5'
        }
        return p
      })

      // Every so often an agent hands work to the V: a bolt of light travels in, then a ring.
      if (time > nextPulse) {
        pulses.push({ sat: pulseIndex % SATELLITES.length, born: time })
        pulseIndex += 1
        nextPulse = time + 1.1 + Math.random() * 0.9
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pl = pulses[i]
        const t = (time - pl.born) / 0.55
        if (t >= 1) {
          pulses.splice(i, 1)
          waves.push({ born: time })
          flash = 1
          continue
        }
        const from = positions[pl.sat]
        const e = t * t
        const hx = from.x * (1 - e)
        const hy = from.y * (1 - e)
        const tx = from.x * (1 - Math.max(0, e - 0.25))
        const ty = from.y * (1 - Math.max(0, e - 0.25))
        const g = back.createLinearGradient(px(tx), px(ty), px(hx), px(hy))
        g.addColorStop(0, `rgba(${SATELLITES[pl.sat].color},0)`)
        g.addColorStop(1, `rgba(${SATELLITES[pl.sat].color},0.95)`)
        back.globalAlpha = 1
        back.strokeStyle = g
        back.lineWidth = 2
        back.beginPath()
        back.moveTo(px(tx), px(ty))
        back.lineTo(px(hx), px(hy))
        back.stroke()
        back.fillStyle = '#ffffff'
        back.beginPath()
        back.arc(px(hx), px(hy), 1.8, 0, Math.PI * 2)
        back.fill()
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const t = (time - waves[i].born) / 1.4
        if (t >= 1) {
          waves.splice(i, 1)
          continue
        }
        const r = 12 + t * 40
        back.globalAlpha = (1 - t) * 0.5
        back.strokeStyle = '#dbe5f4'
        back.lineWidth = 1.2 * (1 - t) + 0.3
        back.beginPath()
        back.ellipse(size / 2, size / 2, (r * size) / 100, (r * 0.42 * size) / 100, rad(-8), 0, Math.PI * 2)
        back.stroke()
      }
      back.globalAlpha = 1
      front.globalAlpha = 1

      flash *= 0.92
      const float = Math.sin(time * 0.9) * size * 0.012
      if (markRef.current) {
        markRef.current.style.transform = `translate3d(0, ${float}px, 0) perspective(900px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`
        markRef.current.style.filter = `brightness(${1 + flash * 0.35}) drop-shadow(0 0 ${8 + flash * 22}px rgba(219,229,244,${0.18 + flash * 0.4}))`
      }
      if (haloRef.current) {
        haloRef.current.style.transform = `rotate(${time * 14}deg) scale(${1 + flash * 0.06})`
      }
    }

    if (reduced || !inView) {
      // Fill trails once so the still frame shows the comets too.
      for (let k = TRAIL; k >= 0; k--) draw(6 - k * 0.03, 0, 0)
      return () => ro.disconnect()
    }

    let raf = 0
    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    const start = performance.now() - 6000
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      tx = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / r.height)) * -12
      ty = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / r.width)) * 14
    }
    const frame = (now: number) => {
      cx += (tx - cx) * 0.06
      cy += (ty - cy) * 0.06
      draw((now - start) / 1000, cx, cy)
      raf = requestAnimationFrame(frame)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
    }
  }, [inView, reduced])

  return (
    <div ref={rootRef} className={`relative aspect-square w-full select-none ${inView ? '' : 'paused'}`} aria-hidden="true">
      <div className="absolute inset-[10%] rounded-full bg-[radial-gradient(closest-side,rgba(169,191,223,0.2),rgba(169,191,223,0.05)_55%,transparent)]" />
      <div
        ref={haloRef}
        className="absolute inset-[18%] rounded-full opacity-70 blur-xl will-change-transform"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(219,229,244,0.28) 40deg, transparent 110deg, transparent 180deg, rgba(169,191,223,0.22) 230deg, transparent 300deg)',
        }}
      />

      <svg viewBox="0 0 100 100" className="absolute inset-0 z-0 size-full overflow-visible">
        <defs>
          <linearGradient id="ring" x1="0" x2="1">
            <stop offset="0" stopColor="#dbe5f4" stopOpacity="0.04" />
            <stop offset="0.5" stopColor="#dbe5f4" stopOpacity="0.45" />
            <stop offset="1" stopColor="#dbe5f4" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {ORBITS.map((o, i) => (
          <g key={i} transform={`rotate(${o.tilt} 50 50)`}>
            <ellipse cx="50" cy="50" rx={o.rx} ry={o.ry} fill="none" stroke="url(#ring)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <ellipse
              cx="50"
              cy="50"
              rx={o.rx}
              ry={o.ry}
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.75"
              strokeWidth="1.4"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="6 94"
              vectorEffect="non-scaling-stroke"
              className="orbit-glint"
              style={{ animationDuration: `${7 + i * 2.5}s`, animationDirection: i === 1 ? 'reverse' : 'normal' }}
            />
          </g>
        ))}
      </svg>

      <canvas ref={backRef} className="absolute inset-0 z-[1] size-full" />

      <div ref={markRef} className="absolute inset-[25%] z-10 will-change-transform">
        <img src="/assets/vshu-mark.webp" alt="" width={440} height={440} className="size-full" />
        <div className="mark-glint" />
      </div>

      <canvas ref={frontRef} className="pointer-events-none absolute inset-0 z-[15] size-full" />

      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
        {ORBITS.map((o, i) => (
          <path
            key={i}
            d={frontArc(o)}
            fill="none"
            stroke="#e9eff8"
            strokeOpacity={i === 0 ? 0.5 : 0.26}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {SATELLITES.map((sat, i) => (
        <div
          key={sat.label}
          ref={(el) => {
            satRefs.current[i] = el
          }}
          className="absolute top-1/2 left-1/2 -mt-1 -ml-1 will-change-transform"
        >
          <span
            className="block size-2 rounded-full bg-white"
            style={{ boxShadow: `0 0 14px 3px rgba(${sat.color},0.75)`, background: `rgb(${sat.color})` }}
          />
          <span className="absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-[10px] whitespace-nowrap text-dim">
            {sat.label}
          </span>
        </div>
      ))}
    </div>
  )
}
