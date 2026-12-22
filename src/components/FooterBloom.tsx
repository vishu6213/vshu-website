import { useEffect, useRef } from 'react'

function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

interface StemSpec {
  relX: number
  relY: number
  angle: number
  len: number
  bend: number
  bend2: number
  layer: number
  endType: 'poppy' | 'pod' | 'leaf' | 'curl'
  flowerScale: number
  petalSeed: number
  delayMs: number
  hasLeafAlong: boolean
  leafT: number
  leafSide: number
  strokeW: number
  // runtime state (mutated by the frame loop)
  wind: number
  windV: number
  hover: number
  spin: number
  cutAt: number
  tipX: number
  tipY: number
  tipR: number
}

interface Petal {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  size: number
  age: number
  seed: number
}

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  size: number
}

/** A letter is a little spring-loaded body: it drops in, squashes on landing and leans toward the cursor. */
interface GlyphNode {
  ch: string
  idx: number
  x: number
  y: number
  w: number
  cx: number
  offY: number
  vy: number
  sq: number
  sqV: number
  tilt: number
  tiltV: number
  dropAt: number
  landedAt: number
  stems: StemSpec[]
}

interface Butterfly {
  x: number
  y: number
  tx: number
  ty: number
  angle: number
  phase: number
  size: number
  perched: boolean
  seed: number
}

interface Blade {
  x: number
  h: number
  lean: number
  phase: number
  shade: number
  part: number
}

/** A flower the visitor planted: a seed falls, lands in the meadow, sprouts and blooms. */
interface Plant {
  x: number
  gy: number
  sy: number
  svy: number
  rot: number
  landedAt: number
  len: number
  seed: number
  wiltAt: number
  wind: number
  windV: number
  curve: number
  tipX: number
  tipY: number
  tipR: number
}

interface Firefly {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  orbit: number
  k: number
  glow: number
  hist: number[]
}

interface Impact {
  x: number
  at: number
  s: number
  r: number
}

const PAL = {
  ribBg: '#030406',
  stem: '#52525B',
  stemHi: '#A1A1AA',
  core: '#09090B',
  stamen: '#F4F4F5',
}

const FLOWER_THEMES = [
  { inner: '#FFFFFF', mid: '#D4D4D8', edge: '#52525B', line: 'rgba(255, 255, 255, 0.65)', glow: 'rgba(255, 255, 255, 0.16)' },
]

const GRASS = [
  { color: '#1d1f24', lw: 1.5 },
  { color: '#34373e', lw: 1.25 },
  { color: '#5a5f69', lw: 1 },
]

const WORD = 'vshu'

export function FooterBloom() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let rafId = 0
    let hasTriggered = false
    let pointerX = -9999
    let pointerY = -9999
    let pointerActive = false
    const butterflies: Butterfly[] = []
    const petals: Petal[] = []
    const motes: Mote[] = []
    const blades: Blade[] = []
    const plants: Plant[] = []
    const fireflies: Firefly[] = []
    const impacts: Impact[] = []
    let inView = false
    // pointer velocity (px/s), smoothed + decaying; drives the wind field
    let pvx = 0
    let pvy = 0
    let lastMoveT = 0
    let sheenX = 0
    let sheenY = 0
    let sheenAmt = 0
    let windG = 0

    const seed = 0x56534855
    const nodes: GlyphNode[] = []
    // Curated per-letter stem specs so blooms spread evenly across v, s, h, u without overlapping
    const letterLayouts: Array<Array<{ rx: number; ry: number; ang: number; len: number; end: StemSpec['endType']; layer: number; fScale: number; bend: number }>> = [
      // v
      [
        { rx: -0.22, ry: -0.45, ang: -Math.PI / 2 - 0.24, len: 42, end: 'poppy', layer: 0, fScale: 8.6, bend: -9 },
        { rx: 0.18, ry: -0.32, ang: -Math.PI / 2 + 0.18, len: 29, end: 'pod', layer: 1, fScale: 7.4, bend: 7 },
      ],
      // s
      [
        { rx: -0.1, ry: -0.44, ang: -Math.PI / 2 - 0.12, len: 46, end: 'poppy', layer: 1, fScale: 9.2, bend: -10 },
        { rx: 0.22, ry: -0.36, ang: -Math.PI / 2 + 0.26, len: 31, end: 'curl', layer: 0, fScale: 7.2, bend: 8 },
      ],
      // h
      [
        { rx: -0.18, ry: -0.58, ang: -Math.PI / 2 - 0.16, len: 30, end: 'pod', layer: 0, fScale: 7.4, bend: -6 },
        { rx: 0.14, ry: -0.42, ang: -Math.PI / 2 + 0.1, len: 40, end: 'poppy', layer: 1, fScale: 8.4, bend: 8 },
        { rx: 0.28, ry: -0.28, ang: -Math.PI / 2 + 0.34, len: 24, end: 'leaf', layer: 0, fScale: 7.2, bend: 5 },
      ],
      // u
      [
        { rx: -0.16, ry: -0.4, ang: -Math.PI / 2 - 0.14, len: 34, end: 'curl', layer: 1, fScale: 7.4, bend: -7 },
        { rx: 0.16, ry: -0.42, ang: -Math.PI / 2 + 0.18, len: 45, end: 'poppy', layer: 0, fScale: 9.0, bend: 9 },
      ],
    ]

    for (let i = 0; i < WORD.length; i++) {
      const rng = mulberry32(seed ^ Math.imul(i + 1, 2654435761))
      const specs = letterLayouts[i] ?? []
      const stems: StemSpec[] = specs.map((sp, k) => ({
        relX: sp.rx,
        relY: sp.ry,
        angle: sp.ang,
        len: sp.len,
        bend: sp.bend,
        bend2: -sp.bend * 0.65,
        layer: sp.layer,
        endType: sp.end,
        flowerScale: sp.fScale,
        petalSeed: Math.floor(rng() * 100000),
        // measured from the moment the letter lands
        delayMs: 180 + k * 150,
        hasLeafAlong: rng() < 0.72,
        leafT: 0.36 + rng() * 0.3,
        leafSide: k % 2 === 0 ? -1 : 1,
        strokeW: 0.8 + rng() * 0.3,
        wind: 0,
        windV: 0,
        hover: 0,
        spin: 0,
        cutAt: 0,
        tipX: -9999,
        tipY: -9999,
        tipR: 0,
      }))
      nodes.push({
        ch: WORD[i],
        idx: i,
        x: 0,
        y: 0,
        w: 0,
        cx: 0,
        offY: 0,
        vy: 0,
        sq: 0,
        sqV: 0,
        tilt: 0,
        tiltV: 0,
        dropAt: reducedMotion ? 1 : 0,
        landedAt: reducedMotion ? 1 : 0,
        stems,
      })
    }

    let fontSize = 320
    let width = 1240
    let height = 520
    let meadowH = 60
    let bladeW = 0
    let isCompact = false

    const getFont = (sz: number) => `600 ${sz}px "Bricolage Grotesque", "Geist", ui-sans-serif, system-ui, sans-serif`

    function layout() {
      if (!wrap || !canvas || !ctx) return
      const rect = wrap.getBoundingClientRect()
      width = Math.max(260, rect.width)
      isCompact = window.innerWidth < 640

      // measure once at 100px, then scale: the word takes ~55% of the width (82% on phones), capped
      ctx.font = getFont(100)
      const track100 = -6
      const w100: number[] = []
      let total100 = 0
      for (let i = 0; i < nodes.length; i++) {
        const cw = ctx.measureText(nodes[i].ch).width
        w100.push(cw)
        total100 += cw + (i < nodes.length - 1 ? track100 : 0)
      }
      const target = isCompact ? 0.82 : 0.55
      fontSize = clamp((width * target * 100) / Math.max(1, total100), 56, 400)
      const k = fontSize / 100
      const track = track100 * k
      const totalW = total100 * k

      meadowH = Math.round(clamp(fontSize * 0.2, 34, 84))
      const headRoom = Math.max(isCompact ? 110 : 130, fontSize * (isCompact ? 0.62 : 0.52))
      height = Math.round(headRoom + fontSize * 0.74 + meadowH * 0.6)

      wrap.style.height = `${height}px`
      const dpr = Math.min(1.25, window.devicePixelRatio || 1)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (motes.length === 0) {
        const mr = mulberry32(seed ^ 0x9e3779b9)
        const count = isCompact ? 12 : 22
        for (let i = 0; i < count; i++) {
          motes.push({
            x: mr() * width,
            y: mr() * height,
            vx: (mr() - 0.5) * 6,
            vy: -4 - mr() * 10,
            phase: mr() * Math.PI * 2,
            size: 0.8 + mr() * 1.6,
          })
        }
      }

      if (fireflies.length === 0) {
        const fr = mulberry32(seed ^ 0x2545f491)
        const count = isCompact ? 9 : 16
        for (let i = 0; i < count; i++) {
          fireflies.push({
            x: fr() * width,
            y: height * (0.35 + fr() * 0.5),
            vx: 0,
            vy: 0,
            phase: fr() * Math.PI * 2,
            orbit: 18 + fr() * 70,
            k: 0.35 + fr() * 1.3,
            glow: 0.5,
            hist: [],
          })
        }
      }

      // full-width meadow; blade heights are relative to meadowH so a resize only re-spaces them
      if (Math.round(width) !== bladeW) {
        bladeW = Math.round(width)
        blades.length = 0
        const br = mulberry32(seed ^ 0x51ed27)
        const count = Math.min(isCompact ? 220 : 560, Math.floor(width / (isCompact ? 1.9 : 2.7)))
        for (let i = 0; i < count; i++) {
          blades.push({
            x: ((i + br()) / count) * width,
            h: 0.4 + br() * 0.8,
            lean: (br() - 0.5) * 0.4,
            phase: br() * Math.PI * 2,
            shade: Math.floor(br() * 3),
            part: 0,
          })
        }
      }

      let x = (width - totalW) / 2
      const y = height - meadowH * 0.6
      for (let i = 0; i < nodes.length; i++) {
        const w = w100[i] * k
        nodes[i].x = x
        nodes[i].y = y
        nodes[i].w = w
        nodes[i].cx = x + w / 2
        x += w + track
      }
    }

    function bezierPoint(p0x: number, p0y: number, p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number, t: number) {
      const mt = 1 - t
      const mt2 = mt * mt
      const t2 = t * t
      return {
        x: mt2 * mt * p0x + 3 * mt2 * t * p1x + 3 * mt * t2 * p2x + t2 * t * p3x,
        y: mt2 * mt * p0y + 3 * mt2 * t * p1y + 3 * mt * t2 * p2y + t2 * t * p3y,
      }
    }

    function bezierTangent(p0x: number, p0y: number, p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number, t: number) {
      const mt = 1 - t
      const dx = 3 * mt * mt * (p1x - p0x) + 6 * mt * t * (p2x - p1x) + 3 * t * t * (p3x - p2x)
      const dy = 3 * mt * mt * (p1y - p0y) + 6 * mt * t * (p2y - p1y) + 3 * t * t * (p3y - p2y)
      return Math.atan2(dy, dx)
    }

    function drawLeaf(x: number, y: number, angle: number, size: number, side: number, growP: number) {
      if (!ctx || growP <= 0.05) return
      const s = size * Math.min(1, growP)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle + side * 0.62)
      const grad = ctx.createLinearGradient(0, 0, s, 0)
      grad.addColorStop(0, PAL.stem)
      grad.addColorStop(1, PAL.stemHi)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(0, 0)
      const lobes = 4
      for (let i = 1; i <= lobes; i++) {
        const t = i / lobes
        const lx = s * t
        const ly = -s * 0.24 * Math.sin(t * Math.PI)
        ctx.lineTo(lx - s * 0.05, ly * 0.45)
        ctx.lineTo(lx, ly)
      }
      ctx.lineTo(s * 1.05, 0)
      for (let i = lobes; i >= 1; i--) {
        const t = i / lobes
        const lx = s * t
        const ly = s * 0.24 * Math.sin(t * Math.PI)
        ctx.lineTo(lx, ly)
        ctx.lineTo(lx - s * 0.05, ly * 0.45)
      }
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = PAL.ribBg
      ctx.lineWidth = Math.max(0.8, s * 0.04)
      ctx.beginPath()
      ctx.moveTo(s * 0.08, 0)
      ctx.lineTo(s * 0.88, 0)
      ctx.stroke()
      ctx.restore()
    }

    function drawPod(x: number, y: number, angle: number, r: number, growP: number) {
      if (!ctx || growP <= 0.05) return
      const s = r * Math.min(1, growP)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle + Math.PI / 2)
      const grad = ctx.createLinearGradient(-s * 0.5, -s * 1.4, s * 0.5, 0)
      grad.addColorStop(0, PAL.stemHi)
      grad.addColorStop(1, PAL.stem)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.ellipse(0, -s * 0.65, s * 0.48, s * 0.7, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(0, -s * 1.36, s * 0.52, s * 0.16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = PAL.ribBg
      ctx.lineWidth = Math.max(0.8, s * 0.065)
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath()
        ctx.moveTo(i * s * 0.13, -s * 1.3)
        ctx.quadraticCurveTo(i * s * 0.22, -s * 0.65, i * s * 0.11, -s * 0.02)
        ctx.stroke()
      }
      ctx.restore()
    }

    function drawCurl(x: number, y: number, angle: number, size: number, growP: number, unfurl = 0) {
      if (!ctx || growP <= 0.05) return
      const turns = 1.6 * Math.min(1, growP) * (1 - unfurl * 0.62)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.strokeStyle = PAL.stemHi
      ctx.lineWidth = Math.max(1.1, size * 0.075)
      ctx.lineCap = 'round'
      ctx.beginPath()
      const steps = 20
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const th = t * turns * Math.PI * 2
        const rad = size * (1 - t * 0.85) * 0.5
        const px = Math.cos(th) * rad - rad
        const py = Math.sin(th) * rad
        if (i === 0) ctx.moveTo(0, 0)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      ctx.restore()
    }

    function drawPoppy(
      x: number,
      y: number,
      angle: number,
      size: number,
      pSeed: number,
      bloomP: number,
      leanAngle: number,
      themeIdx: number,
      hover = 0,
      spin = 0,
    ) {
      if (!ctx || bloomP <= 0.02) return
      const fTheme = FLOWER_THEMES[themeIdx % FLOWER_THEMES.length]
      const rng = mulberry32(pSeed)
      const spring = bloomP < 1 ? 1 - Math.pow(1 - bloomP, 3) * Math.cos(bloomP * Math.PI * 2.2) : 1
      const r = size * Math.max(0.15, spring) * (1 + hover * 0.18)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle + Math.PI / 2 + leanAngle * 0.5 + spin)

      if (hover > 0.01 && bloomP > 0.35) {
        const hg = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.4)
        hg.addColorStop(0, `rgba(255,255,255,${0.26 * hover})`)
        hg.addColorStop(0.45, `rgba(200,214,235,${0.08 * hover})`)
        hg.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = hg
        ctx.beginPath()
        ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2)
        ctx.fill()
      }

      if (bloomP > 0.35) {
        const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45)
        halo.addColorStop(0, fTheme.glow)
        halo.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2)
        ctx.fill()
      }

      for (let p = 0; p < 4; p++) {
        const petalDelay = p * 0.12
        const pp = Math.max(0, Math.min(1, (bloomP - petalDelay) / (1 - petalDelay * 0.7)))
        if (pp <= 0.02) continue
        const baseAng = (p * Math.PI) / 2 + (rng() - 0.5) * 0.22
        const pr = r * (0.9 + rng() * 0.16) * pp
        ctx.save()
        ctx.rotate(baseAng)
        const pGrad = ctx.createRadialGradient(0, -pr * 0.18, pr * 0.05, 0, -pr * 0.55, pr * 1.02)
        pGrad.addColorStop(0, fTheme.inner)
        pGrad.addColorStop(0.58, fTheme.mid)
        pGrad.addColorStop(1, fTheme.edge)
        ctx.fillStyle = pGrad
        ctx.beginPath()
        ctx.moveTo(0, 0)
        const lobes = 8
        for (let i = 0; i <= lobes; i++) {
          const lt = i / lobes
          const a = -0.66 + lt * 1.32
          const crinkle = 1 + Math.sin(lt * Math.PI * 4 + p * 2.1) * 0.075
          ctx.lineTo(Math.sin(a) * pr * crinkle, -Math.cos(a) * pr * crinkle)
        }
        ctx.closePath()
        ctx.fill()

        ctx.strokeStyle = fTheme.line
        ctx.lineWidth = Math.max(0.55, size * 0.02)
        for (let v = -1; v <= 1; v++) {
          ctx.beginPath()
          ctx.moveTo(0, -pr * 0.16)
          ctx.quadraticCurveTo(v * pr * 0.15, -pr * 0.54, v * pr * 0.25, -pr * 0.86)
          ctx.stroke()
        }
        ctx.restore()
      }

      if (bloomP > 0.28) {
        const coreScale = Math.min(1, (bloomP - 0.28) / 0.45)
        const cr = r * 0.22 * coreScale
        ctx.fillStyle = PAL.stamen
        for (let s = 0; s < 11; s++) {
          const sa = (s / 11) * Math.PI * 2 + 0.15
          const sr = cr * 1.48
          ctx.beginPath()
          ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, Math.max(0.9, cr * 0.15), 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = PAL.core
        ctx.beginPath()
        ctx.arc(0, 0, cr, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = PAL.stamen
        ctx.lineWidth = Math.max(0.75, cr * 0.14)
        ctx.globalAlpha = 0.78
        for (let k = 0; k < 5; k++) {
          const ka = (k / 5) * Math.PI * 2 - Math.PI / 2
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(ka) * cr * 0.78, Math.sin(ka) * cr * 0.78)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      }
      ctx.restore()
    }

    function drawButterfly(b: Butterfly) {
      if (!ctx) return
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.angle)
      const flap = Math.sin(b.phase) * 0.65 + 0.35
      const size = b.size
      ctx.fillStyle = '#FFFFFF'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
      ctx.lineWidth = 0.6
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(side * (0.35 + flap * 0.65), 1)
        ctx.beginPath()
        ctx.moveTo(0, -size * 0.1)
        ctx.bezierCurveTo(size * 0.95, -size * 0.95, size * 1.15, size * 0.05, 0, size * 0.25)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, size * 0.15)
        ctx.bezierCurveTo(size * 0.85, size * 0.25, size * 0.65, size * 0.95, 0, size * 0.45)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      ctx.fillStyle = PAL.core
      ctx.beginPath()
      ctx.ellipse(0, size * 0.12, size * 0.08, size * 0.34, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    function drawPetal(p: Petal, alpha: number) {
      if (!ctx) return
      const flutter = Math.sin(p.age * 6 + p.seed) // tumbling flip
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.scale(0.35 + Math.abs(flutter) * 0.65, 1)
      ctx.globalAlpha = alpha
      const g = ctx.createRadialGradient(0, -p.size * 0.2, p.size * 0.05, 0, -p.size * 0.5, p.size)
      g.addColorStop(0, '#FFFFFF')
      g.addColorStop(0.6, '#D4D4D8')
      g.addColorStop(1, '#71717A')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, 0)
      for (let i = 0; i <= 6; i++) {
        const a = -0.66 + (i / 6) * 1.32
        const c = 1 + Math.sin(i * 1.7 + p.seed) * 0.07
        ctx.lineTo(Math.sin(a) * p.size * c, -Math.cos(a) * p.size * c)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    function burstPetals(stem: { tipX: number; tipY: number; tipR: number }) {
      const n = 4 + Math.floor(Math.random() * 2)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.5
        const sp = 40 + Math.random() * 80
        petals.push({
          x: stem.tipX + Math.cos(a) * stem.tipR * 0.4,
          y: stem.tipY + Math.sin(a) * stem.tipR * 0.4,
          vx: Math.cos(a) * sp + pvx * 0.05,
          vy: Math.sin(a) * sp - 70,
          rot: a + Math.PI / 2,
          vr: (Math.random() - 0.5) * 5,
          size: stem.tipR * (0.6 + Math.random() * 0.3),
          age: 0,
          seed: Math.random() * 100,
        })
      }
      // a puff of pollen from the core
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2
        motes.push({
          x: stem.tipX,
          y: stem.tipY,
          vx: Math.cos(a) * (20 + Math.random() * 40),
          vy: Math.sin(a) * (20 + Math.random() * 40) - 20,
          phase: Math.random() * 6,
          size: 0.8 + Math.random() * 1.2,
        })
      }
      if (petals.length > 60) petals.splice(0, petals.length - 60)
      if (motes.length > 60) motes.splice(0, motes.length - 60)
    }

    /** Map a point in the letter's rest pose into canvas space (squash, tilt and drop applied). */
    const letterPt = (n: GlyphNode, lx: number, ly: number) => {
      const sx = 1 + n.sq * 0.7
      const sy = 1 - n.sq
      const rx = (lx - n.cx) * sx
      const ry = (ly - n.y) * sy
      const c = Math.cos(n.tilt)
      const s = Math.sin(n.tilt)
      return { x: n.cx + rx * c - ry * s, y: n.y + n.offY + rx * s + ry * c }
    }
    const letterHit = (n: GlyphNode, x: number, y: number) => {
      if (!n.dropAt) return false
      const bottom = n.y + n.offY
      const top = bottom - fontSize * 0.74 * (1 - n.sq)
      return x >= n.x && x <= n.x + n.w && y >= top && y <= bottom
    }
    const visible = (n: GlyphNode, now: number) => reducedMotion || (n.dropAt > 0 && now >= n.dropAt)

    const pushImpact = (x: number, s: number, r: number) => {
      impacts.push({ x, at: performance.now(), s, r })
      if (impacts.length > 8) impacts.shift()
    }
    const dustPuff = (x: number, y: number, spread: number, n: number) => {
      for (let i = 0; i < n; i++) {
        motes.push({
          x: x + (Math.random() - 0.5) * spread,
          y: y - Math.random() * 6,
          vx: (Math.random() - 0.5) * 70,
          vy: -10 - Math.random() * 40,
          phase: Math.random() * 6,
          size: 0.6 + Math.random() * 1,
        })
      }
      if (motes.length > 70) motes.splice(0, motes.length - 70)
    }

    const jump = (n: GlyphNode) => {
      n.vy = n.offY > -4 ? -(820 + Math.random() * 240) : n.vy - 320
      n.sqV -= 5.5
      n.tiltV += (Math.random() - 0.5) * 5
      for (const st of n.stems) st.windV += (Math.random() - 0.5) * 560
      pushImpact(n.cx, 0.9, n.w * 0.9 + 60)
    }

    const plant = (cx: number, cy: number) => {
      const gy = height - meadowH * (0.12 + Math.random() * 0.3)
      plants.push({
        x: clamp(cx, 14, width - 14),
        gy,
        sy: Math.max(8, Math.min(cy, gy) - 120),
        svy: 0,
        rot: Math.random() * 6,
        landedAt: 0,
        len: fontSize * (0.26 + Math.random() * 0.2) + meadowH * 0.7,
        seed: Math.floor(Math.random() * 100000),
        wiltAt: 0,
        wind: 0,
        windV: (Math.random() - 0.5) * 40,
        curve: (Math.random() - 0.5) * 0.6,
        tipX: -9999,
        tipY: -9999,
        tipR: 0,
      })
      // keep the garden tidy: the oldest of more than eight flowers wilts away
      const alive = plants.filter((p) => !p.wiltAt)
      if (alive.length > 8) alive[0].wiltAt = performance.now()
    }

    const scatterFireflies = (x: number, y: number) => {
      for (const f of fireflies) {
        const dx = f.x - x
        const dy = f.y - y
        const d = Math.hypot(dx, dy) || 1
        if (d > 320) continue
        const p = (520 + Math.random() * 420) * (1 - d / 380)
        f.vx += (dx / d) * p
        f.vy += (dy / d) * p
      }
    }

    let lastTime = performance.now()
    const frame = (now: number) => {
      if (!inView) {
        rafId = 0
        return
      }
      // the garden is gentle motion: 30fps is plenty and halves the canvas cost
      if (now - lastTime < 31) {
        rafId = requestAnimationFrame(frame)
        return
      }
      const dt = Math.min(50, now - lastTime)
      const dts = dt / 1000
      lastTime = now
      ctx.clearRect(0, 0, width, height)
      // cursor velocity decays when the pointer rests
      const decay = Math.exp(-dt / 140)
      pvx *= decay
      pvy *= decay

      const boilTick = reducedMotion ? 0 : Math.floor(now / 120)
      const anchors: { x: number; y: number; r: number }[] = []
      const baseY = nodes.length ? nodes[0].y : height

      // ---------- letter physics ----------
      if (!reducedMotion) {
        for (const n of nodes) {
          if (!n.dropAt || now < n.dropAt) continue
          n.vy += 3400 * dts
          n.offY += n.vy * dts
          if (n.offY >= 0) {
            n.offY = 0
            if (n.vy > 140) {
              n.sqV += n.vy * 0.0024
              for (const st of n.stems) st.windV += (Math.random() - 0.5) * n.vy * 0.28
              pushImpact(n.cx, Math.min(1.1, n.vy * 0.0009), n.w * 0.8 + 50)
              dustPuff(n.cx, n.y, n.w * 0.8, n.vy > 600 ? 6 : 2)
              n.vy = -n.vy * 0.32
              if (!n.landedAt) n.landedAt = now
            } else n.vy = 0
          }
          n.sqV += (-n.sq * 320 - n.sqV * 13) * dts
          n.sq = clamp(n.sq + n.sqV * dts, -0.3, 0.38)
          let tgt = 0
          if (pointerActive) {
            const dx = pointerX - n.cx
            const d = Math.hypot(dx, pointerY - (n.y - fontSize * 0.4))
            const reach = fontSize * 1.6
            if (d < reach) tgt = clamp(dx / (fontSize * 6), -0.07, 0.07) * (1 - d / reach)
            // brushing across a letter nudges it in the direction of the swipe
            if (letterHit(n, pointerX, pointerY)) n.tiltV += clamp(pvx, -1500, 1500) * 0.0035 * dts * 3.6
          }
          n.tiltV += ((tgt - n.tilt) * 110 - n.tiltV * 9) * dts
          n.tilt = clamp(n.tilt + n.tiltV * dts, -0.28, 0.28)
        }
      }

      // ---------- dusk backlight: a soft glow drifting warm → cool behind the word ----------
      const cyc = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin((now / 46000) * Math.PI * 2)
      const gr = Math.round(255 + (190 - 255) * cyc)
      const gg = Math.round(234 + (208 - 234) * cyc)
      const gb = Math.round(212 + (242 - 212) * cyc)
      const tint = `${gr},${gg},${gb}`
      {
        const gx = width / 2 + (reducedMotion ? 0 : Math.sin(now * 0.00007) * width * 0.08)
        const gy = baseY - fontSize * 0.42
        const R = fontSize * 1.8
        const bg = ctx.createRadialGradient(gx, gy, 0, gx, gy, R)
        bg.addColorStop(0, `rgba(${tint},0.10)`)
        bg.addColorStop(0.5, `rgba(${tint},0.035)`)
        bg.addColorStop(1, `rgba(${tint},0)`)
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, width, height)
        const hz = ctx.createLinearGradient(0, height - meadowH * 2.6, 0, height - meadowH * 0.4)
        hz.addColorStop(0, `rgba(${tint},0)`)
        hz.addColorStop(1, `rgba(${tint},0.045)`)
        ctx.fillStyle = hz
        ctx.fillRect(0, height - meadowH * 2.6, width, meadowH * 2.2)
      }

      const drawLayer = (layer: number) => {
        for (const n of nodes) {
          if (!n.landedAt) continue
          for (const stem of n.stems) {
            if (stem.layer !== layer) continue
            const stemAge = Math.max(0, now - n.landedAt - stem.delayMs)
            const growP = reducedMotion ? 1 : Math.min(1, stemAge / 640)
            let bloomP = reducedMotion ? 1 : Math.max(0, Math.min(1, (stemAge - 260) / 580))
            if (growP <= 0.01) continue
            // a picked flower stays bare for a moment, then springs back open
            if (stem.cutAt) {
              const since = now - stem.cutAt
              const regrow = Math.max(0, Math.min(1, (since - 2600) / 1100))
              bloomP *= regrow
              if (regrow >= 1) stem.cutAt = 0
            }

            const scale = fontSize / 100
            const o = letterPt(n, n.x + n.w * (0.5 + stem.relX), n.y + fontSize * stem.relY)
            const ox = o.x
            const oy = o.y
            const birthSway = reducedMotion ? 0 : Math.exp(-stemAge / 900) * Math.sin(stemAge * 0.008) * 8
            const breeze = reducedMotion ? 0 : Math.sin(now * 0.0014 + n.idx * 0.75 + stem.petalSeed) * 3.2

            let leanX = 0
            let leanY = 0
            let gust = 0
            if (pointerActive && !reducedMotion) {
              const dx = pointerX - ox
              const dy = pointerY - oy
              const dist = Math.hypot(dx, dy)
              if (dist < 260 && dist > 1) {
                const pull = (1 - dist / 260) * 16
                leanX = (dx / dist) * pull
                leanY = (dy / dist) * pull * 0.55
              }
              // wind: a fast swipe nearby pushes stems along the swipe direction
              const wd = Math.hypot(pointerX - ox, pointerY - (oy - stem.len * fontSize * 0.005))
              if (wd < 300) gust = pvx * (1 - wd / 300) * 0.9
            }
            if (!reducedMotion) {
              const acc = gust - stem.wind * 38 - stem.windV * 5.5
              stem.windV += acc * dts
              stem.wind = Math.max(-46, Math.min(46, stem.wind + stem.windV * dts))
              leanX += stem.wind
            }
            const hoverT = pointerActive && Math.hypot(pointerX - stem.tipX, pointerY - stem.tipY) < stem.tipR * 1.35 + 6 ? 1 : 0
            stem.hover += (hoverT - stem.hover) * Math.min(1, dt / 140)
            stem.spin += dts * stem.hover * 0.9

            const spread = isCompact ? 0.72 : 1
            const ang = -Math.PI / 2 + (stem.angle + Math.PI / 2) * spread + n.tilt
            const len = stem.len * scale * growP
            const dx = Math.cos(ang)
            const dy = Math.sin(ang)
            const px = -dy
            const py = dx
            const tipX = ox + dx * len + (birthSway + breeze) * 0.85 * spread + leanX
            const tipY = oy + dy * len + leanY
            const boil = ((boilTick + stem.petalSeed) % 3) - 1
            const b1 = stem.bend * scale * growP * spread + boil * 0.45
            const b2 = stem.bend2 * scale * growP * spread - boil * 0.4
            const c1x = ox + dx * len * 0.34 + px * b1 + (birthSway + breeze) * 0.25 + leanX * 0.25
            const c1y = oy + dy * len * 0.34 + py * b1 + leanY * 0.25
            const c2x = ox + dx * len * 0.68 + px * b2 + (birthSway + breeze) * 0.65 + leanX * 0.65
            const c2y = oy + dy * len * 0.68 + py * b2 + leanY * 0.65

            ctx.save()
            ctx.globalAlpha = 0.86
            const sGrad = ctx.createLinearGradient(ox, oy, tipX, tipY)
            sGrad.addColorStop(0, PAL.stem)
            sGrad.addColorStop(1, PAL.stemHi)
            ctx.strokeStyle = sGrad
            ctx.lineWidth = Math.max(1.2, stem.strokeW * scale)
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(ox, oy)
            ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY)
            ctx.stroke()

            if (stem.hasLeafAlong && growP > stem.leafT) {
              const lp = bezierPoint(ox, oy, c1x, c1y, c2x, c2y, tipX, tipY, stem.leafT)
              const la = bezierTangent(ox, oy, c1x, c1y, c2x, c2y, tipX, tipY, stem.leafT)
              drawLeaf(lp.x, lp.y, la, 11 * scale, stem.leafSide, Math.min(1, (growP - stem.leafT) / 0.35))
            }

            const tipAngle = bezierTangent(ox, oy, c1x, c1y, c2x, c2y, tipX, tipY, 0.98)
            const fSize = stem.flowerScale * scale
            stem.tipX = tipX
            stem.tipY = tipY
            stem.tipR = stem.endType === 'poppy' ? fSize : fSize * 0.7
            if (stem.endType === 'poppy') {
              drawPoppy(tipX, tipY, tipAngle, fSize, stem.petalSeed, bloomP, Math.atan2(leanX, 30), n.idx, stem.hover, stem.spin)
              if (bloomP > 0.5) anchors.push({ x: tipX, y: tipY, r: fSize })
            } else if (stem.endType === 'pod') {
              drawPod(tipX, tipY, tipAngle, fSize * 0.38 * (1 - stem.hover * 0.35), bloomP)
              // buds crack open into a small bloom while hovered
              if (stem.hover > 0.03) drawPoppy(tipX, tipY, tipAngle, fSize * 0.62, stem.petalSeed, stem.hover * bloomP, 0, n.idx, 0, stem.spin)
            } else if (stem.endType === 'leaf') {
              drawLeaf(tipX, tipY, tipAngle, fSize * 1.05 * (1 + stem.hover * 0.15), 0, bloomP)
            } else {
              drawCurl(tipX, tipY, tipAngle, fSize * 0.82, bloomP, stem.hover)
            }
            ctx.restore()
          }
        }
      }

      drawLayer(0)

      // ---------- brushed chrome letters, each with its own squash / tilt ----------
      ctx.save()
      ctx.font = getFont(fontSize)
      ctx.textBaseline = 'alphabetic'
      const lgTop = -fontSize * 0.78
      const lgBot = fontSize * 0.14
      if (!reducedMotion) {
        sheenAmt += ((pointerActive ? 1 : 0) - sheenAmt) * Math.min(1, dt / 220)
        sheenX += (pointerX - sheenX) * Math.min(1, dt / 90)
        sheenY += (pointerY - sheenY) * Math.min(1, dt / 90)
      }
      const sweepX = (((now * 0.00011) % 1.7) - 0.35) * width
      for (const n of nodes) {
        if (!visible(n, now)) continue
        ctx.save()
        ctx.translate(n.cx, n.y + n.offY)
        ctx.rotate(n.tilt)
        ctx.scale(1 + n.sq * 0.7, 1 - n.sq)
        const grad = ctx.createLinearGradient(-fontSize * 0.1, lgTop, fontSize * 0.1, lgBot)
        grad.addColorStop(0.08, '#ffffff')
        grad.addColorStop(0.46, '#cfd7e3')
        grad.addColorStop(0.74, '#8a95a6')
        grad.addColorStop(1.0, '#e3e9f2')
        ctx.fillStyle = grad
        ctx.globalAlpha = 0.92
        ctx.fillText(n.ch, -n.w / 2, 0)
        if (!reducedMotion) {
          ctx.globalAlpha = 1
          if (sheenAmt > 0.01) {
            const lx = sheenX - n.cx
            const ly = sheenY - (n.y + n.offY)
            const sr = fontSize * 0.55
            const sg = ctx.createRadialGradient(lx, ly, 0, lx, ly, sr)
            sg.addColorStop(0, `rgba(255,255,255,${0.55 * sheenAmt})`)
            sg.addColorStop(0.4, `rgba(226,234,246,${0.18 * sheenAmt})`)
            sg.addColorStop(1, 'rgba(255,255,255,0)')
            ctx.fillStyle = sg
            ctx.fillText(n.ch, -n.w / 2, 0)
          }
          const bx = sweepX - n.cx
          const band = fontSize * 0.5
          const lg = ctx.createLinearGradient(bx - band, lgBot, bx + band, lgTop)
          lg.addColorStop(0, 'rgba(255,255,255,0)')
          lg.addColorStop(0.5, 'rgba(255,255,255,0.3)')
          lg.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.fillStyle = lg
          ctx.fillText(n.ch, -n.w / 2, 0)
        }
        ctx.restore()
      }
      ctx.restore()

      drawLayer(1)

      // ---------- planted flowers (behind the grass) ----------
      for (let i = plants.length - 1; i >= 0; i--) {
        const p = plants[i]
        if (!p.landedAt) {
          p.svy += 1500 * dts
          p.sy += p.svy * dts
          p.rot += dts * 7
          if (p.sy >= p.gy) {
            p.sy = p.gy
            p.landedAt = now
            pushImpact(p.x, 0.55, 46)
            dustPuff(p.x, p.gy, 10, 4)
          }
          continue
        }
        const age = now - p.landedAt
        const g = Math.min(1, age / 900)
        const growP = 1 - Math.pow(1 - g, 3)
        const bloomP = clamp((age - 520) / 720, 0, 1)
        const wiltP = p.wiltAt ? Math.min(1, (now - p.wiltAt) / 1400) : 0
        if (wiltP >= 1) {
          plants.splice(i, 1)
          continue
        }
        let gust = 0
        if (pointerActive) {
          const wd = Math.hypot(pointerX - p.x, pointerY - (p.gy - p.len * 0.6))
          if (wd < 240) gust = pvx * (1 - wd / 240) * 0.9
        }
        p.windV += (gust - p.wind * 38 - p.windV * 5.5) * dts
        p.wind = clamp(p.wind + p.windV * dts, -40, 40)
        const sway = Math.sin(now * 0.0016 + p.seed) * 4 + windG * 40
        const L = p.len * growP * (1 - wiltP * 0.35)
        const droop = wiltP * L * 0.45 * (p.curve < 0 ? -1 : 1)
        const tipX = p.x + p.curve * L * 0.4 + sway + p.wind + droop
        const tipY = p.gy - L + wiltP * L * 0.4
        const c1x = p.x
        const c1y = p.gy - L * 0.4
        const c2x = p.x + p.curve * L * 0.2 + (sway + p.wind) * 0.5 + droop * 0.6
        const c2y = p.gy - L * 0.78
        ctx.save()
        ctx.globalAlpha = 0.86 * (1 - wiltP * 0.85)
        ctx.strokeStyle = PAL.stemHi
        ctx.lineWidth = Math.max(1, fontSize * 0.008)
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(p.x, p.gy)
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY)
        ctx.stroke()
        if (growP > 0.45) {
          const lp = bezierPoint(p.x, p.gy, c1x, c1y, c2x, c2y, tipX, tipY, 0.42)
          const la = bezierTangent(p.x, p.gy, c1x, c1y, c2x, c2y, tipX, tipY, 0.42)
          drawLeaf(lp.x, lp.y, la, Math.max(7, fontSize * 0.07), p.curve < 0 ? 1 : -1, (growP - 0.45) / 0.4)
        }
        const tipAngle = bezierTangent(p.x, p.gy, c1x, c1y, c2x, c2y, tipX, tipY, 0.98)
        const size = Math.max(8, fontSize * 0.058)
        drawPoppy(tipX, tipY, tipAngle, size, p.seed, bloomP * (1 - wiltP * 0.7), Math.atan2(p.wind, 30), 0)
        ctx.restore()
        p.tipX = tipX
        p.tipY = tipY
        p.tipR = size
        if (bloomP > 0.5 && !p.wiltAt) anchors.push({ x: tipX, y: tipY, r: size })
      }

      // ---------- meadow: full-width grass that sways and parts around the cursor ----------
      {
        const gTop = height - meadowH * 0.9
        const ground = ctx.createLinearGradient(0, gTop, 0, height)
        ground.addColorStop(0, 'rgba(3,4,6,0)')
        ground.addColorStop(1, 'rgba(3,4,6,0.95)')
        ctx.fillStyle = ground
        ctx.fillRect(0, gTop, width, height - gTop)

        const breezeG = reducedMotion ? 0 : Math.sin(now * 0.00055) * 0.07 + Math.sin(now * 0.0013 + 1.3) * 0.035
        windG += (breezeG - windG) * Math.min(1, dt / 400)
        const nearGround = pointerActive && pointerY > height - meadowH * 2.4
        const R = isCompact ? 54 : 74
        if (!reducedMotion) {
          for (const b of blades) {
            let tgt = 0
            if (nearGround) {
              const dx = b.x - pointerX
              const ad = Math.abs(dx)
              if (ad < R) {
                const f = 1 - ad / R
                tgt += (dx < 0 ? -1 : 1) * f * f * 0.9
              }
              if (ad < 170) tgt += clamp(pvx * 0.0006, -0.6, 0.6) * (1 - ad / 170)
            }
            for (const im of impacts) {
              const age = (now - im.at) / 1000
              if (age > 1.4) continue
              const dx = b.x - im.x
              const ad = Math.abs(dx)
              if (ad < im.r) tgt += (dx < 0 ? -1 : 1) * im.s * Math.exp(-age * 3.2) * (1 - ad / im.r)
            }
            b.part += (tgt - b.part) * Math.min(1, dt / 90)
          }
        }
        ctx.lineCap = 'round'
        for (let s = 0; s < GRASS.length; s++) {
          ctx.strokeStyle = GRASS[s].color
          ctx.lineWidth = GRASS[s].lw
          ctx.beginPath()
          for (const b of blades) {
            if (b.shade !== s) continue
            const H = b.h * meadowH
            const sway = reducedMotion ? 0 : Math.sin(now * 0.0017 + b.phase + b.x * 0.006) * 0.1 + windG
            const bend = clamp(b.lean + sway + b.part, -1.2, 1.2)
            const tipX = b.x + bend * H * 0.8
            const tipY = height + 1 - H * (1 - Math.min(0.45, Math.abs(bend) * 0.35))
            ctx.moveTo(b.x, height + 1)
            ctx.quadraticCurveTo(b.x + bend * H * 0.15, height - H * 0.55, tipX, tipY)
          }
          ctx.stroke()
        }
      }

      // falling seeds land on top of the grass
      for (const p of plants) {
        if (p.landedAt) continue
        ctx.save()
        ctx.strokeStyle = 'rgba(228,228,231,0.25)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(p.x, p.sy - 4)
        ctx.lineTo(p.x, p.sy - 4 - Math.min(40, p.svy * 0.05))
        ctx.stroke()
        ctx.translate(p.x, p.sy)
        ctx.rotate(p.rot)
        ctx.fillStyle = '#e4e4e7'
        ctx.beginPath()
        ctx.ellipse(0, 0, 2.2, 4.4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      if (!reducedMotion) {
        // ground fog drifting along the base of the letters
        for (let i = 0; i < 4; i++) {
          const fx = width * (0.12 + i * 0.26) + Math.sin(now * 0.00009 * (i + 1) + i * 1.7) * width * 0.12
          const ry = fontSize * (0.1 + i * 0.015)
          const rx = width * 0.32
          ctx.save()
          ctx.translate(fx, baseY - meadowH * 0.2)
          ctx.scale(rx / ry, 1)
          const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, ry)
          fg.addColorStop(0, 'rgba(196,206,222,0.06)')
          fg.addColorStop(1, 'rgba(196,206,222,0)')
          ctx.fillStyle = fg
          ctx.beginPath()
          ctx.arc(0, 0, ry, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }

        // pollen drifting up, swept by the cursor's wind
        ctx.save()
        for (let i = motes.length - 1; i >= 0; i--) {
          const m = motes[i]
          m.phase += dts * 1.3
          if (pointerActive) {
            const d = Math.hypot(pointerX - m.x, pointerY - m.y)
            if (d < 180) {
              m.vx += pvx * (1 - d / 180) * dts * 1.6
              m.vy += pvy * (1 - d / 180) * dts * 1.6
            }
          }
          m.vx *= Math.exp(-dts * 1.2)
          m.vy += (-8 - m.vy) * dts * 0.8
          m.x += (m.vx + Math.sin(m.phase) * 6) * dts
          m.y += m.vy * dts
          if (m.y < -10) {
            if (motes.length > (isCompact ? 12 : 22)) {
              motes.splice(i, 1)
              continue
            }
            m.y = height + 6
            m.x = Math.random() * width
          }
          if (m.x < -10) m.x = width + 8
          if (m.x > width + 10) m.x = -8
          const tw = 0.45 + 0.55 * Math.sin(m.phase * 2.3 + m.size * 3)
          ctx.globalAlpha = 0.1 * tw
          ctx.fillStyle = '#e6edf7'
          ctx.beginPath()
          ctx.arc(m.x, m.y, m.size * 4, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 0.7 * tw
          ctx.beginPath()
          ctx.arc(m.x, m.y, m.size * 0.8, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()

        // falling petals: gravity, air drag and a side-to-side flutter
        for (let i = petals.length - 1; i >= 0; i--) {
          const p = petals[i]
          p.age += dts
          p.vy += 70 * dts
          p.vx += Math.sin(p.age * 3 + p.seed) * 40 * dts
          const drag = Math.exp(-dts * 1.6)
          p.vx *= drag
          p.vy = Math.min(p.vy * drag + 20 * dts, 90)
          p.x += p.vx * dts
          p.y += p.vy * dts
          p.rot += p.vr * dts
          const life = 4.2
          if (p.age > life || p.y > height + 30) {
            petals.splice(i, 1)
            continue
          }
          drawPetal(p, Math.min(1, (life - p.age) / 1.2))
        }

        // fireflies: a lagging swarm that trails the cursor and glows brighter near flowers
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.lineCap = 'round'
        for (let i = 0; i < fireflies.length; i++) {
          const f = fireflies[i]
          f.phase += dts * (0.7 + f.k * 0.8)
          let tx: number
          let ty: number
          if (pointerActive) {
            tx = pointerX + Math.cos(f.phase * 1.3) * f.orbit
            ty = pointerY + Math.sin(f.phase * 1.7) * f.orbit * 0.6
          } else if (anchors.length) {
            const a = anchors[i % anchors.length]
            tx = a.x + Math.cos(f.phase) * (a.r + f.orbit)
            ty = a.y + Math.sin(f.phase * 0.8) * (a.r + f.orbit * 0.6)
          } else {
            tx = width * (0.2 + 0.6 * ((i * 0.618) % 1)) + Math.cos(f.phase) * f.orbit
            ty = baseY - fontSize * 0.5 + Math.sin(f.phase * 0.7) * f.orbit
          }
          const stiff = 4 + f.k * 9
          const damp = 2 * Math.sqrt(stiff) * 0.75
          f.vx += ((tx - f.x) * stiff - f.vx * damp) * dts
          f.vy += ((ty - f.y) * stiff - f.vy * damp) * dts
          const sp = Math.hypot(f.vx, f.vy)
          if (sp > 1100) {
            f.vx *= 1100 / sp
            f.vy *= 1100 / sp
          }
          f.x += f.vx * dts
          f.y += f.vy * dts
          f.hist.push(f.x, f.y)
          if (f.hist.length > 16) f.hist.splice(0, f.hist.length - 16)
          let near = 0
          for (const a of anchors) {
            const d = Math.hypot(a.x - f.x, a.y - f.y)
            near = Math.max(near, 1 - d / (a.r + 90))
          }
          f.glow += (0.4 + 0.6 * clamp(near, 0, 1) - f.glow) * Math.min(1, dt / 200)
          const blink = 0.6 + 0.4 * Math.sin(f.phase * 3.1 + i)
          const al = f.glow * blink
          for (let h = 2; h < f.hist.length; h += 2) {
            ctx.strokeStyle = `rgba(${tint},${(0.16 * al * h) / f.hist.length})`
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.moveTo(f.hist[h - 2], f.hist[h - 1])
            ctx.lineTo(f.hist[h], f.hist[h + 1])
            ctx.stroke()
          }
          const halo = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12)
          halo.addColorStop(0, `rgba(${tint},${0.32 * al})`)
          halo.addColorStop(1, `rgba(${tint},0)`)
          ctx.fillStyle = halo
          ctx.beginPath()
          ctx.arc(f.x, f.y, 12, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = `rgba(255,255,255,${0.85 * al})`
          ctx.beginPath()
          ctx.arc(f.x, f.y, 1.3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      for (const b of butterflies) {
        b.phase += dt * 0.018
        if (!b.perched && anchors.length > 0) {
          let best = anchors[0]
          let bestD = Infinity
          for (const a of anchors) {
            const d = Math.hypot(a.x - b.x, a.y - b.y)
            if (d < bestD) {
              bestD = d
              best = a
            }
          }
          b.tx = best.x
          b.ty = best.y - best.r * 0.35
        }
        const dx = b.tx - b.x
        const dy = b.ty - b.y
        const dist = Math.hypot(dx, dy)
        if (dist > 4) {
          b.perched = false
          const spd = Math.min(dist, dt * 0.22)
          b.x += (dx / dist) * spd
          b.y += (dy / dist) * spd + Math.sin(now * 0.01 + b.seed) * 0.6
          b.angle = Math.atan2(dy, dx) + Math.PI / 2
        } else {
          b.perched = true
          b.phase = Math.sin(now * 0.004 + b.seed) * 0.4
        }
        drawButterfly(b)
      }

      rafId = requestAnimationFrame(frame)
    }

    const kick = () => {
      if (!rafId && inView) {
        lastTime = performance.now()
        rafId = requestAnimationFrame(frame)
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const e = entries[0]
        if (!e) return
        inView = e.isIntersecting
        if (e.isIntersecting && e.intersectionRatio >= 0.2 && !hasTriggered) {
          hasTriggered = true
          if (!reducedMotion) {
            const t0 = performance.now()
            nodes.forEach((n, i) => {
              n.dropAt = t0 + 150 + i * 210
              n.offY = -(height + fontSize * 0.3)
              n.vy = 0
            })
          }
        }
        kick()
      },
      { threshold: [0, 0.2, 0.4] },
    )
    observer.observe(wrap)

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const nx = e.clientX - r.left
      const ny = e.clientY - r.top
      const t = performance.now()
      if (pointerActive && lastMoveT) {
        const dtm = Math.max(8, t - lastMoveT) / 1000
        const k = 0.35
        pvx += ((nx - pointerX) / dtm - pvx) * k
        pvy += ((ny - pointerY) / dtm - pvy) * k
        pvx = Math.max(-1800, Math.min(1800, pvx))
        pvy = Math.max(-1800, Math.min(1800, pvy))
      } else {
        sheenX = nx
        sheenY = ny
      }
      lastMoveT = t
      pointerX = nx
      pointerY = ny
      pointerActive = true
      let over = false
      for (const n of nodes) {
        if (letterHit(n, nx, ny)) over = true
        for (const st of n.stems) {
          if (Math.hypot(nx - st.tipX, ny - st.tipY) < st.tipR * 1.35 + 6) over = true
        }
      }
      canvas.style.cursor = over ? 'pointer' : ny > height - meadowH * 1.6 ? 'copy' : 'crosshair'
    }
    const onLeave = () => {
      pointerActive = false
      lastMoveT = 0
    }
    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const cx = e.clientX - r.left
      const cy = e.clientY - r.top
      if (!reducedMotion) {
        scatterFireflies(cx, cy)
        // clicking an open poppy scatters its petals; it regrows a few seconds later
        for (const n of nodes) {
          for (const st of n.stems) {
            if (st.endType !== 'poppy' || st.cutAt) continue
            if (Math.hypot(cx - st.tipX, cy - st.tipY) < st.tipR * 1.2) {
              st.cutAt = performance.now()
              burstPetals(st)
              return
            }
          }
        }
        // a planted flower can be picked too; it wilts away after shedding its petals
        for (const p of plants) {
          if (!p.landedAt || p.wiltAt) continue
          if (Math.hypot(cx - p.tipX, cy - p.tipY) < p.tipR * 1.2) {
            p.wiltAt = performance.now()
            burstPetals(p)
            return
          }
        }
        for (const n of nodes) {
          if (letterHit(n, cx, cy)) {
            jump(n)
            return
          }
        }
        if (cy > height - meadowH * 1.6) {
          plant(cx, cy)
          return
        }
      }
      butterflies.push({
        x: Math.random() < 0.5 ? -20 : width + 20,
        y: Math.max(30, Math.min(height - 40, cy)),
        tx: cx,
        ty: cy,
        angle: 0,
        phase: Math.random() * Math.PI * 2,
        size: 11 + Math.random() * 4,
        perched: false,
        seed: Math.random() * 1000,
      })
      if (butterflies.length > 5) butterflies.shift()
    }

    layout()
    document.fonts?.load('600 120px "Bricolage Grotesque"').then(layout)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null
    ro?.observe(wrap)
    window.addEventListener('resize', layout)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerdown', onDown)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
      ro?.disconnect()
      window.removeEventListener('resize', layout)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
    }
  }, [])

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair touch-pan-y" />
      <p className="pointer-events-none absolute inset-x-0 top-5 px-5 text-center font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase sm:top-7">
        hover the letters · click the meadow to plant
      </p>
    </div>
  )
}
