import { useEffect, useRef } from 'react'
import { useInView, useReduced } from '../lib/motion'

interface OrbitSpec {
  rx: number
  ry: number
  tilt: number
}

const PRIMARY_ORBIT: OrbitSpec = { rx: 46, ry: 15.5, tilt: -14 }
const SECONDARY_ORBIT: OrbitSpec = { rx: 38, ry: 12, tilt: 16 }

const NODES = [
  { orbit: PRIMARY_ORBIT, phase: 0.4, speed: 0.32, radius: 2.3, color: '238,244,255' },
  { orbit: PRIMARY_ORBIT, phase: 3.54, speed: 0.32, radius: 1.8, color: '169,191,223' },
  { orbit: SECONDARY_ORBIT, phase: 1.9, speed: -0.24, radius: 1.6, color: '219,229,244' },
]

const TRAIL_STEPS = 32
const rad = (deg: number) => (deg * Math.PI) / 180

function ellipsePoint(o: OrbitSpec, theta: number) {
  const c = Math.cos(rad(o.tilt))
  const s = Math.sin(rad(o.tilt))
  const ex = o.rx * Math.cos(theta)
  const ey = o.ry * Math.sin(theta)
  return { x: ex * c - ey * s, y: ex * s + ey * c, depth: Math.sin(theta) }
}

function frontArcPath(o: OrbitSpec) {
  const a = ellipsePoint(o, 0)
  const b = ellipsePoint(o, Math.PI)
  return `M ${50 + a.x} ${50 + a.y} A ${o.rx} ${o.ry} ${o.tilt} 0 1 ${50 + b.x} ${50 + b.y}`
}

/**
 * Studio-grade chrome Vshu emblem with precision gyroscope rings, subtle dual-plane orbital
 * filaments, and physical pointer-tracked studio lighting.
 */
export function OrbitMark() {
  const rootRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLDivElement>(null)
  const sheenRef = useRef<HTMLDivElement>(null)
  const bezelRef = useRef<SVGGElement>(null)
  const backRef = useRef<HTMLCanvasElement>(null)
  const frontRef = useRef<HTMLCanvasElement>(null)
  const rippleRef = useRef<(() => void) | null>(null)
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

    const trails: { x: number; y: number; d: number }[][] = NODES.map(() => [])
    const waves: { born: number }[] = []
    let simTime = 4.2
    let flash = 0
    let hovered = false

    const px = (v: number) => size / 2 + (v * size) / 100

    rippleRef.current = () => {
      waves.push({ born: simTime })
      flash = 0.85
    }

    const draw = (time: number, dt: number, tiltX: number, tiltY: number, light: { x: number; y: number }) => {
      back.clearRect(0, 0, size, size)
      front.clearRect(0, 0, size, size)

      // Smooth orbital filament trails + precision nodes split cleanly across back and front planes.
      NODES.forEach((node, i) => {
        const p = ellipsePoint(node.orbit, node.phase + time * node.speed)
        const depth = (p.depth + 1) / 2
        const trail = trails[i]
        trail.unshift({ x: p.x, y: p.y, d: p.depth })
        if (trail.length > TRAIL_STEPS) trail.pop()

        for (let k = 1; k < trail.length; k++) {
          const a = trail[k - 1]
          const b = trail[k]
          const fade = 1 - k / trail.length
          const ctx = a.d > 0 ? front : back
          ctx.lineCap = 'round'
          ctx.globalAlpha = fade * fade * (0.14 + ((a.d + 1) / 2) * 0.42)
          ctx.strokeStyle = `rgb(${node.color})`
          ctx.lineWidth = 1.45 * fade + 0.25
          ctx.beginPath()
          ctx.moveTo(px(a.x), px(a.y))
          ctx.lineTo(px(b.x), px(b.y))
          ctx.stroke()
        }

        const nCtx = p.depth > 0 ? front : back
        const nr = node.radius * (0.78 + depth * 0.36)
        const gx = px(p.x)
        const gy = px(p.y)

        // Soft optical halo around node
        const halo = nCtx.createRadialGradient(gx, gy, 0, gx, gy, nr * 4.5)
        halo.addColorStop(0, `rgba(${node.color}, ${0.42 + depth * 0.35})`)
        halo.addColorStop(1, `rgba(${node.color}, 0)`)
        nCtx.globalAlpha = 1
        nCtx.fillStyle = halo
        nCtx.beginPath()
        nCtx.arc(gx, gy, nr * 4.5, 0, Math.PI * 2)
        nCtx.fill()

        // Crisp node core
        nCtx.globalAlpha = 0.55 + depth * 0.45
        nCtx.fillStyle = '#ffffff'
        nCtx.beginPath()
        nCtx.arc(gx, gy, nr, 0, Math.PI * 2)
        nCtx.fill()
      })

      // Subtle expanding lens ripple on click
      for (let i = waves.length - 1; i >= 0; i--) {
        const age = (time - waves[i].born) / 1.15
        if (age >= 1) {
          waves.splice(i, 1)
          continue
        }
        const radius = (18 + age * 29) * (size / 100)
        back.globalAlpha = (1 - age) * 0.4
        back.strokeStyle = '#dbe5f4'
        back.lineWidth = (1 - age) * 1.2 + 0.3
        back.beginPath()
        back.arc(size / 2, size / 2, radius, 0, Math.PI * 2)
        back.stroke()
      }

      back.globalAlpha = 1
      front.globalAlpha = 1

      flash *= Math.pow(0.12, dt)
      const levitate = Math.sin(time * 0.95) * size * 0.01

      if (markRef.current) {
        markRef.current.style.transform = `translate3d(0, ${levitate}px, 0) perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`
        markRef.current.style.filter = `brightness(${1.02 + flash * 0.22}) drop-shadow(0 18px 32px rgba(0,0,0,0.85)) drop-shadow(0 0 ${14 + flash * 18}px rgba(219,229,244,${0.14 + flash * 0.26}))`
      }

      if (sheenRef.current) {
        sheenRef.current.style.setProperty('--lx', `${light.x}%`)
        sheenRef.current.style.setProperty('--ly', `${light.y}%`)
        sheenRef.current.style.opacity = String(hovered ? 0.65 : 0.28 + flash * 0.4)
      }

      if (bezelRef.current) {
        bezelRef.current.setAttribute('transform', `rotate(${(time * 4.5) % 360} 50 50)`)
      }
    }

    if (reduced || !inView) {
      for (let k = TRAIL_STEPS; k >= 0; k--) draw(4.2 - k * 0.03, 0.016, 0, 0, { x: 46, y: 28 })
      return () => ro.disconnect()
    }

    let raf = 0
    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    let lx = 46
    let ly = 28
    let tlx = 46
    let tly = 28
    let last = performance.now()

    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      const nx = (e.clientX - (r.left + r.width / 2)) / r.width
      const ny = (e.clientY - (r.top + r.height / 2)) / r.height
      tx = Math.max(-1, Math.min(1, ny)) * -10
      ty = Math.max(-1, Math.min(1, nx)) * 12
      tlx = Math.max(10, Math.min(90, ((e.clientX - r.left) / r.width) * 100))
      tly = Math.max(10, Math.min(90, ((e.clientY - r.top) / r.height) * 100))
    }

    const onEnter = () => {
      hovered = true
    }
    const onLeave = () => {
      hovered = false
      tx = 0
      ty = 0
      tlx = 46
      tly = 28
    }

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      simTime += dt
      cx += (tx - cx) * 0.065
      cy += (ty - cy) * 0.065
      lx += (tlx - lx) * 0.08
      ly += (tly - ly) * 0.08
      draw(simTime, dt, cx, cy, { x: lx, y: ly })
      raf = requestAnimationFrame(frame)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    root.addEventListener('pointerenter', onEnter)
    root.addEventListener('pointerleave', onLeave)
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerenter', onEnter)
      root.removeEventListener('pointerleave', onLeave)
      rippleRef.current = null
    }
  }, [inView, reduced])

  const ticks = Array.from({ length: 48 }, (_, i) => i * (360 / 48))

  return (
    <div
      ref={rootRef}
      onClick={() => rippleRef.current?.()}
      className={`relative aspect-square w-full cursor-pointer select-none ${inView ? '' : 'paused'}`}
      aria-hidden="true"
    >
      {/* Subtle studio softbox backdrop behind the brushed chrome V */}
      <div className="pointer-events-none absolute inset-[12%] rounded-full bg-[radial-gradient(closest-side,rgba(219,229,244,0.14),rgba(169,191,223,0.035)_58%,transparent)]" />

      {/* Precision watch-bezel ring + subtle back orbital lines */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-0 size-full overflow-visible">
        <defs>
          <linearGradient id="vshu-precision-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="0.5" stopColor="#a9bfdf" stopOpacity="0.1" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {/* Precision rotating outer degree ticks */}
        <g ref={bezelRef}>
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#dbe5f4"
            strokeOpacity="0.08"
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
          {ticks.map((deg, idx) => (
            <line
              key={deg}
              x1="50"
              y1={idx % 4 === 0 ? '3.2' : '4.1'}
              x2="50"
              y2="5.2"
              stroke="#dbe5f4"
              strokeOpacity={idx % 4 === 0 ? '0.26' : '0.11'}
              strokeWidth="0.7"
              vectorEffect="non-scaling-stroke"
              transform={`rotate(${deg} 50 50)`}
            />
          ))}
        </g>

        {[PRIMARY_ORBIT, SECONDARY_ORBIT].map((o, i) => (
          <g key={i} transform={`rotate(${o.tilt} 50 50)`}>
            <ellipse
              cx="50"
              cy="50"
              rx={o.rx}
              ry={o.ry}
              fill="none"
              stroke="url(#vshu-precision-ring)"
              strokeWidth="0.9"
              vectorEffect="non-scaling-stroke"
            />
            <ellipse
              cx="50"
              cy="50"
              rx={o.rx}
              ry={o.ry}
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.58"
              strokeWidth="1.2"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="4.5 95.5"
              vectorEffect="non-scaling-stroke"
              className="orbit-glint"
              style={{ animationDuration: `${9 + i * 3.5}s`, animationDirection: i === 1 ? 'reverse' : 'normal' }}
            />
          </g>
        ))}
      </svg>

      {/* Back plane orbital trails & nodes */}
      <canvas ref={backRef} className="pointer-events-none absolute inset-0 z-[1] size-full" />

      {/* Center Brushed-Chrome Vshu Emblem */}
      <div ref={markRef} className="absolute inset-[21%] z-10 will-change-transform">
        <img
          src="/assets/vshu-mark.webp"
          alt=""
          width={440}
          height={440}
          className="size-full mix-blend-screen [mask-image:radial-gradient(closest-side,black_78%,transparent_100%)]"
        />

        {/* Built-in diagonal brushed-metal glint */}
        <div className="mark-glint" />

        {/* Pointer-tracked softbox highlight masked onto the chrome facets */}
        <div
          ref={sheenRef}
          className="pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-300"
          style={{
            WebkitMaskImage: 'url("/assets/vshu-mark.webp")',
            maskImage: 'url("/assets/vshu-mark.webp")',
            maskMode: 'luminance',
            WebkitMaskSize: '100% 100%',
            maskSize: '100% 100%',
            background:
              'radial-gradient(circle at var(--lx, 46%) var(--ly, 28%), rgba(255,255,255,0.78), rgba(219,229,244,0.18) 34%, transparent 62%)',
          }}
        />
      </div>

      {/* Front plane orbital trails & nodes crossing cleanly over the V */}
      <canvas ref={frontRef} className="pointer-events-none absolute inset-0 z-[15] size-full" />

      {/* Foreground specular arc crossing over the center */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
        <path
          d={frontArcPath(PRIMARY_ORBIT)}
          fill="none"
          stroke="#eef4ff"
          strokeOpacity="0.48"
          strokeWidth="0.95"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={frontArcPath(SECONDARY_ORBIT)}
          fill="none"
          stroke="#dbe5f4"
          strokeOpacity="0.24"
          strokeWidth="0.8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}
