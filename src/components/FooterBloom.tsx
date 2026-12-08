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
}

interface GlyphNode {
  ch: string
  idx: number
  x: number
  y: number
  w: number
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
    let triggerTime = 0
    let pointerX = -9999
    let pointerY = -9999
    let pointerActive = false
    const butterflies: Butterfly[] = []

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
        delayMs: i * 160 + k * 130,
        hasLeafAlong: rng() < 0.72,
        leafT: 0.36 + rng() * 0.3,
        leafSide: k % 2 === 0 ? -1 : 1,
        strokeW: 0.8 + rng() * 0.3,
      }))
      nodes.push({ ch: WORD[i], idx: i, x: 0, y: 0, w: 0, stems })
    }

    let fontSize = 320
    let width = 1240
    let height = 520
    let isCompact = false

    const getFont = (sz: number) => `600 ${sz}px "Bricolage Grotesque", "Geist", ui-sans-serif, system-ui, sans-serif`

    function layout() {
      if (!wrap || !canvas || !ctx) return
      const rect = wrap.getBoundingClientRect()
      width = Math.max(260, rect.width)
      isCompact = window.innerWidth < 640
      fontSize = Math.min(Math.max(84, window.innerWidth * 0.34), 552)

      ctx.font = getFont(fontSize)
      let track = fontSize * -0.06
      const widths: number[] = []
      let totalW = 0
      for (let i = 0; i < nodes.length; i++) {
        const cw = ctx.measureText(nodes[i].ch).width
        widths.push(cw)
        totalW += cw + (i < nodes.length - 1 ? track : 0)
      }
      // Leave horizontal breathing room on mobile so outer poppies never clip
      const maxWidthRatio = isCompact ? 0.86 : 0.94
      if (totalW > width * maxWidthRatio) {
        const ratio = (width * maxWidthRatio) / totalW
        fontSize *= ratio
        ctx.font = getFont(fontSize)
        track = fontSize * -0.06
        totalW = 0
        for (let i = 0; i < nodes.length; i++) {
          widths[i] = ctx.measureText(nodes[i].ch).width
          totalW += widths[i] + (i < nodes.length - 1 ? track : 0)
        }
      }

      const headRoom = Math.max(isCompact ? 115 : 130, fontSize * (isCompact ? 0.62 : 0.5))
      const visibleTextH = fontSize * 0.78
      height = Math.round(headRoom + visibleTextH)

      wrap.style.height = `${height}px`
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      let x = Math.max(0, (width - totalW) / 2)
      const y = height + fontSize * 0.03
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].x = x
        nodes[i].y = y
        nodes[i].w = widths[i]
        x += widths[i] + track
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

    function drawCurl(x: number, y: number, angle: number, size: number, growP: number) {
      if (!ctx || growP <= 0.05) return
      const turns = 1.6 * Math.min(1, growP)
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

    function drawPoppy(x: number, y: number, angle: number, size: number, pSeed: number, bloomP: number, leanAngle: number, themeIdx: number) {
      if (!ctx || bloomP <= 0.02) return
      const fTheme = FLOWER_THEMES[themeIdx % FLOWER_THEMES.length]
      const rng = mulberry32(pSeed)
      const spring = bloomP < 1 ? 1 - Math.pow(1 - bloomP, 3) * Math.cos(bloomP * Math.PI * 2.2) : 1
      const r = size * Math.max(0.15, spring)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle + Math.PI / 2 + leanAngle * 0.5)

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

    let lastTime = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(50, now - lastTime)
      lastTime = now
      ctx.clearRect(0, 0, width, height)

      const elapsed = hasTriggered ? now - triggerTime : 0
      const boilTick = reducedMotion ? 0 : Math.floor(now / 120)
      const anchors: { x: number; y: number; r: number }[] = []

      const drawLayer = (layer: number) => {
        if (!hasTriggered) return
        for (const n of nodes) {
          for (const stem of n.stems) {
            if (stem.layer !== layer) continue
            const stemAge = Math.max(0, elapsed - stem.delayMs)
            const growP = reducedMotion ? 1 : Math.min(1, stemAge / 640)
            const bloomP = reducedMotion ? 1 : Math.max(0, Math.min(1, (stemAge - 260) / 580))
            if (growP <= 0.01) continue

            const scale = fontSize / 100
            const ox = n.x + n.w * (0.5 + stem.relX)
            const oy = n.y + fontSize * stem.relY
            const birthSway = reducedMotion ? 0 : Math.exp(-stemAge / 900) * Math.sin(stemAge * 0.008) * 8
            const breeze = reducedMotion ? 0 : Math.sin(now * 0.0014 + n.idx * 0.75 + stem.petalSeed) * 3.2

            let leanX = 0
            let leanY = 0
            if (pointerActive && !reducedMotion) {
              const dx = pointerX - ox
              const dy = pointerY - oy
              const dist = Math.hypot(dx, dy)
              if (dist < 260 && dist > 1) {
                const pull = (1 - dist / 260) * 16
                leanX = (dx / dist) * pull
                leanY = (dy / dist) * pull * 0.55
              }
            }

            const spread = isCompact ? 0.72 : 1
            const ang = -Math.PI / 2 + (stem.angle + Math.PI / 2) * spread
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
            if (stem.endType === 'poppy') {
              drawPoppy(tipX, tipY, tipAngle, fSize, stem.petalSeed, bloomP, Math.atan2(leanX, 30), n.idx)
              if (bloomP > 0.5) anchors.push({ x: tipX, y: tipY, r: fSize })
            } else if (stem.endType === 'pod') {
              drawPod(tipX, tipY, tipAngle, fSize * 0.38, bloomP)
            } else if (stem.endType === 'leaf') {
              drawLeaf(tipX, tipY, tipAngle, fSize * 1.05, 0, bloomP)
            } else {
              drawCurl(tipX, tipY, tipAngle, fSize * 0.82, bloomP)
            }
            ctx.restore()
          }
        }
      }

      drawLayer(0)

      // Brushed chrome "vshu" matching Closing.tsx + index.css (.chrome)
      ctx.save()
      ctx.font = getFont(fontSize)
      ctx.textBaseline = 'alphabetic'
      const topY = nodes.length ? nodes[0].y - fontSize * 0.78 : height * 0.3
      const botY = nodes.length ? nodes[0].y + fontSize * 0.14 : height
      const grad = ctx.createLinearGradient(width * 0.48, topY, width * 0.52, botY)
      grad.addColorStop(0.08, '#ffffff')
      grad.addColorStop(0.46, '#cfd7e3')
      grad.addColorStop(0.74, '#8a95a6')
      grad.addColorStop(1.0, '#e3e9f2')
      ctx.fillStyle = grad
      ctx.globalAlpha = 0.9
      for (const n of nodes) {
        ctx.fillText(n.ch, n.x, n.y)
      }
      ctx.restore()

      drawLayer(1)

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

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasTriggered) {
          hasTriggered = true
          triggerTime = performance.now()
        }
      },
      { threshold: 0.12 },
    )
    observer.observe(wrap)

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointerX = e.clientX - r.left
      pointerY = e.clientY - r.top
      pointerActive = true
    }
    const onLeave = () => {
      pointerActive = false
    }
    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const cx = e.clientX - r.left
      const cy = e.clientY - r.top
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
    rafId = requestAnimationFrame(frame)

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
    <div ref={wrapRef} className="relative mx-auto w-full max-w-[1240px] overflow-hidden px-5 sm:px-8" aria-hidden="true">
      <canvas ref={canvasRef} className="block h-full w-full cursor-pointer touch-pan-y" />
    </div>
  )
}
