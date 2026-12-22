import * as THREE from 'three'

/**
 * Cinematic intro scene: thousands of chrome particles fly in and assemble into the "vshu" wordmark,
 * react to the cursor (repel + glow + tilt) and ripple on click. On scroll the word bursts apart and
 * blows apart toward the camera, handing over to the copy below. A planet horizon, an orbit ring and drifting dust give the scene depth on pure black.
 */

export interface HeroSceneHandle {
  setScroll: (p: number) => void
  setActive: (a: boolean) => void
  dispose: () => void
}

const WORD = 'vshu'

function rand(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Rasterises the word and returns normalised points (width = 1, centred). */
function sampleWord(count: number): { pts: Float32Array; aspect: number } {
  const W = 1400
  const H = 520
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#000'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = '700 420px "Bricolage Grotesque", "Geist", system-ui, sans-serif'
  // letter-spacing matches the tight display headline
  try {
    ;(g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-18px'
  } catch {
    /* older browsers */
  }
  g.fillText(WORD, W / 2, H * 0.8)

  const data = g.getImageData(0, 0, W, H).data
  const filled: number[] = []
  let minX = W
  let maxX = 0
  let minY = H
  let maxY = 0
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (data[(y * W + x) * 4] > 128) {
        filled.push(x, y)
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  const r = rand(7)
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const pts = new Float32Array(count * 3)
  const n = filled.length / 2
  for (let i = 0; i < count; i++) {
    const k = Math.floor(r() * n)
    const x = filled[k * 2] + (r() - 0.5) * 2
    const y = filled[k * 2 + 1] + (r() - 0.5) * 2
    pts[i * 3] = (x - cx) / width
    pts[i * 3 + 1] = -(y - cy) / width
    // volumetric thickness so the word has depth when it tilts
    pts[i * 3 + 2] = (r() - 0.5) * 0.045
  }
  return { pts, aspect: height / width }
}

const wordVert = /* glsl */ `
  uniform float uTime;
  uniform float uAssemble;
  uniform float uScroll;
  uniform float uScale;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  uniform float uMouseStrength;
  uniform vec3 uPulse; // xy origin, z start time
  uniform float uHold;  // 0..1 while the pointer is held down
  uniform vec2 uHoldPos;
  attribute vec3 aStart;
  attribute vec4 aRand;
  varying float vAlpha;
  varying float vGlow;
  varying float vShade;

  float easeOutCubic(float t) { return 1.0 - pow(1.0 - t, 3.0); }

  void main() {
    vec3 target = position * uScale;

    // intro: each particle leaves its scattered start with a small personal delay, swirling in
    float delay = aRand.x * 0.45;
    float t = clamp((uAssemble - delay) / 0.55, 0.0, 1.0);
    float e = easeOutCubic(t);
    float swirl = (1.0 - e) * (2.4 + aRand.y * 2.0);
    vec3 s = aStart;
    s.xy = mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl)) * s.xy;
    vec3 pos = mix(s, target, e);

    // idle breathing
    pos.x += sin(uTime * 1.3 + aRand.z * 6.283 + target.y * 4.0) * 0.012;
    pos.y += cos(uTime * 1.1 + aRand.w * 6.283 + target.x * 3.0) * 0.012;
    pos.z += sin(uTime * 0.9 + aRand.y * 6.283) * 0.03;
    // a slow wave rolls through the letters
    pos.z += sin(target.x * 0.9 - uTime * 1.4) * 0.12 * e;

    // cursor: push particles away and lift them toward the camera
    vec2 d = pos.xy - uMouse;
    float dist = length(d);
    float force = smoothstep(1.35, 0.0, dist) * uMouseStrength * e;
    pos.xy += normalize(d + 1e-4) * force * 0.55;
    pos.z += force * (0.6 + aRand.z * 0.9);

    // hold: a gravity well sucks the letters into a swirling vortex around the cursor
    vec2 rel = pos.xy - uHoldPos;
    float sw = uHold * (1.5 + aRand.z * 3.0) + uTime * (1.2 + aRand.x * 2.0) * uHold;
    mat2 R = mat2(cos(sw), -sin(sw), sin(sw), cos(sw));
    vec2 orbit = R * rel * (0.05 + aRand.y * 0.22);
    float pull = uHold * e * (0.6 + 0.4 * smoothstep(uScale, 0.0, length(rel)));
    pos.xy = mix(pos.xy, uHoldPos + orbit, pull);
    pos.z += pull * (aRand.w - 0.5) * 1.4;

    // click ripple
    float pt = uTime - uPulse.z;
    float ring = 0.0;
    if (pt > 0.0 && pt < 3.0) {
      float pd = length(pos.xy - uPulse.xy);
      ring = exp(-pow(pd - pt * 6.5, 2.0) * 2.2) * exp(-pt * 1.2);
      pos.z += ring * 1.6;
      pos.xy += normalize(pos.xy - uPulse.xy + 1e-4) * ring * 0.45;
    }

    // scroll: the word bursts apart and rushes past the camera
    float sc = pow(smoothstep(0.04, 1.0, uScroll), 1.6);
    vec3 dir = normalize(vec3(target.xy + (aRand.yz - 0.5) * 1.5, 0.6 + aRand.w));
    pos += dir * sc * (2.5 + aRand.x * 12.0);
    pos.z += sc * aRand.y * 8.0;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * (0.55 + aRand.w * 0.9) * (1.0 + force * 0.9 + ring * 2.0);
    gl_PointSize = min(size * uPixelRatio * (10.0 / -mv.z), 9.0 * uPixelRatio);

    // brushed chrome: bright crown fading to steel at the baseline, plus a travelling glint
    vShade = clamp(target.y / (uScale * 0.35) * 0.5 + 0.55, 0.0, 1.0);
    float sweep = fract(uTime * 0.11) * 3.2 - 1.6;
    float glint = exp(-pow((target.x / uScale - sweep + target.y / uScale * 0.6) * 9.0, 2.0));
    // one bright light sweep right after the word lands
    float introSweep = (uTime - 2.7) * 1.5 - 1.6;
    float flash = exp(-pow((target.x / uScale - introSweep + target.y / uScale * 0.4) * 6.0, 2.0)) * step(2.7, uTime) * step(uTime, 5.2);
    vGlow = force * 1.2 + ring * 2.5 + glint * 0.9 * e + pull * 0.9 + flash * 1.6;
    // crisp and bright while assembled; fades as it bursts and right in front of the lens
    vAlpha = (0.55 + e * 0.45) * (1.0 - smoothstep(0.55, 1.0, uScroll)) * (1.0 - smoothstep(-2.5, -0.5, mv.z));
  }
`

const wordFrag = /* glsl */ `
  varying float vAlpha;
  varying float vGlow;
  varying float vShade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    // crisp crystal dot with a small soft rim (not a blurry blob)
    float soft = smoothstep(0.5, 0.22, r);
    vec3 steel = vec3(0.54, 0.58, 0.65);
    vec3 silver = vec3(0.81, 0.84, 0.89);
    vec3 white = vec3(1.0);
    vec3 col = mix(steel, silver, smoothstep(0.0, 0.6, vShade));
    col = mix(col, white, smoothstep(0.6, 1.0, vShade));
    col = mix(col, vec3(0.86, 0.9, 0.96), clamp(vGlow, 0.0, 1.0));
    col *= 1.0 + vGlow * 0.8;
    gl_FragColor = vec4(col, soft * soft * vAlpha);
  }
`

const dustVert = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uPixelRatio;
  attribute float aRand;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    // continuous slow drift toward the camera, faster while scrolling (warp)
    float speed = 0.35 + uScroll * 9.0;
    p.z = mod(p.z + uTime * 0.35 + uScroll * 40.0 * (0.5 + aRand), 40.0) - 30.0;
    p.x += sin(uTime * 0.2 + aRand * 20.0) * 0.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min((1.0 + aRand * 2.2) * uPixelRatio * (12.0 / -mv.z) * (1.0 + uScroll * 1.5), 6.0 * uPixelRatio);
    float fadeNear = smoothstep(9.5, 4.0, p.z);
    float fadeFar = smoothstep(-30.0, -18.0, p.z);
    vAlpha = fadeNear * fadeFar * (0.25 + aRand * 0.55) * (0.6 + speed * 0.05);
  }
`

const dustFrag = /* glsl */ `
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    gl_FragColor = vec4(vec3(0.78, 0.84, 0.93), smoothstep(0.5, 0.0, r) * vAlpha);
  }
`

const bgVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`

/**
 * Full-screen backdrop on pure black: a faint twinkling star field and a planet-sized horizon at the
 * bottom of the frame whose thin rim catches a travelling flare (it follows the cursor). Scrolling
 * lifts the horizon toward the camera. Dithered so the dark gradients never band.
 */
const bgFrag = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uReveal;
  uniform vec2 uRes;
  uniform vec2 uMouse;      // 0..1 screen space, smoothed
  uniform float uMouseOn;
  uniform float uHold;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

  float stars(vec2 uv, float scale, float t) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash(id);
    if (h < 0.93) return 0.0;
    vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
    float d = length(f - o * 0.7);
    float tw = 0.55 + 0.45 * sin(t * (1.0 + h * 3.0) + h * 40.0);
    return smoothstep(0.08, 0.0, d) * tw * (h - 0.93) * 14.0;
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = uTime;
    vec3 col = vec3(0.0);

    // --- stars (two depths, drift slightly with the cursor)
    vec2 par = (uMouse - 0.5) * 0.02;
    col += vec3(0.75, 0.82, 0.95) * stars(uv + par, 90.0, t) * 0.55;
    col += vec3(0.85, 0.9, 1.0) * stars(uv + par * 2.0 + 0.37, 46.0, t * 0.7) * 0.75;

    // --- planet horizon
    float R = 2.6;
    float rise = uScroll * 0.42;
    vec2 C = vec2(0.0, -0.5 - R + 0.17 + rise);
    float d = length(p - C) - R;                    // <0 inside the planet
    float ang = atan(p.y - C.y, p.x - C.x) - 1.5708; // 0 at the top of the arc
    float flareAng = (uMouse.x - 0.5) * 0.9 * uMouseOn + sin(t * 0.18) * 0.22;
    float flare = exp(-pow((ang - flareAng) * 5.5, 2.0));
    float sweep = exp(-pow((ang - (fract(t * 0.05) * 2.0 - 1.0) * 0.9) * 9.0, 2.0));
    float landFlash = exp(-pow((t - 3.0) * 2.2, 2.0));
    float rimLight = 0.35 + flare * 1.6 + sweep * 0.5 + uHold * 0.6 + landFlash * 1.4 + uScroll * 0.8;

    float rim = exp(-abs(d) * 160.0) * rimLight;                  // razor-thin limb
    float atmo = exp(-max(d, 0.0) * 9.0) * step(0.0, d) * (0.10 + flare * 0.22);
    float inner = exp(d * 22.0) * step(d, 0.0) * (0.05 + flare * 0.08);
    vec3 ice = vec3(0.78, 0.86, 0.98);
    col += ice * rim * 0.9;
    col += vec3(0.42, 0.52, 0.68) * atmo;
    col += vec3(0.30, 0.36, 0.46) * inner;

    // --- aurora: slow folded curtains hanging over the limb, drifting with time and the cursor
    if (d > 0.0 && d < 0.95) {
    float hx = p.x + (uMouse.x - 0.5) * 0.25 * uMouseOn;
    float edge = 0.16 + sin(hx * 2.3 + t * 0.22) * 0.06 + sin(hx * 5.7 - t * 0.31) * 0.025;
    float hh = d - edge;
    float curtain = hh < 0.0 ? exp(hh * 38.0) : exp(-hh * 4.2);
    float folds = 0.45 + 0.55 * sin(hx * 26.0 + sin(hx * 3.1 + t * 0.35) * 4.0 + t * 0.5);
    folds *= 0.6 + 0.4 * sin(hx * 61.0 - t * 0.8 + sin(hx * 9.0) * 2.0);
    float span = smoothstep(1.35, 0.2, abs(hx + sin(t * 0.07) * 0.35));
    float breathe = 0.75 + 0.25 * sin(t * 0.4);
    vec3 auroraCol = mix(vec3(0.30, 0.95, 0.82), vec3(0.55, 0.45, 1.0), smoothstep(0.0, 0.35, hh) + 0.25 * sin(hx * 1.7 + t * 0.15));
    col += auroraCol * curtain * folds * span * breathe * step(0.0, d) * (0.24 + uScroll * 0.1);
    }

    // --- falling stars: a few meteors at once, each lane on its own clock, random start and angle per cycle
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      float period = 2.6 + fk * 0.9;
      float tt = t + fk * 1.37;
      float cyc = floor(tt / period);
      float ph = fract(tt / period) * period;
      float dur = 1.1 + hash(vec2(cyc, fk + 9.1)) * 0.6;
      vec2 s0 = vec2((hash(vec2(cyc, fk + 1.3)) - 0.3) * aspect * 1.1, 0.25 + hash(vec2(cyc, fk + 4.1)) * 0.3);
      vec2 sdir = normalize(vec2(-0.55 - hash(vec2(cyc, fk + 6.2)) * 0.5, -1.0));
      float life = clamp(ph / dur, 0.0, 1.0);
      vec2 head = s0 + sdir * life * 1.1;
      vec2 rel = p - head;
      float along = dot(rel, -sdir);
      float across = length(rel + sdir * along);
      float tail = step(0.0, along) * exp(-along * 5.0) * exp(-across * 700.0);
      float glowHead = exp(-dot(rel, rel) * 9000.0);
      float fade = step(ph, dur) * sin(life * 3.14159);
      col += vec3(0.85, 0.92, 1.0) * (tail * 1.1 + glowHead * 1.4) * fade;
    }

    // planet body blocks the stars
    col *= mix(1.0, 0.0, smoothstep(0.0, -0.01, d)) ;
    col += ice * rim * 0.9 * step(d, 0.0);

    // anamorphic streak where the flare touches the rim
    vec2 fp = C + vec2(sin(flareAng), cos(flareAng)) * R;
    vec2 fd = p - fp;
    col += vec3(0.7, 0.8, 0.95) * exp(-abs(fd.y) * 140.0) * exp(-abs(fd.x) * 1.6) * 0.35;
    col += vec3(0.7, 0.8, 0.95) * exp(-dot(fd, fd) * 60.0) * 0.25;

    // --- very soft halo behind the wordmark + cursor light
    vec2 hp = (uv - vec2(0.5, 0.56)) * vec2(aspect, 1.0);
    col += vec3(0.4, 0.47, 0.58) * exp(-dot(hp * vec2(0.8, 1.7), hp * vec2(0.8, 1.7)) * 5.0) * 0.06;
    vec2 mp = (uv - uMouse) * vec2(aspect, 1.0);
    col += vec3(0.55, 0.64, 0.8) * exp(-dot(mp, mp) * 14.0) * 0.05 * uMouseOn;

    col *= uReveal * (1.0 - smoothstep(0.65, 1.0, uScroll) * 0.9);
    col += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 255.0;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`

/** A tilted ring of fine particles orbiting the wordmark. Holding the pointer spins it up. */
const ringVert = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uScale;
  uniform float uReveal;
  uniform float uPixelRatio;
  uniform float uSpin;
  attribute vec4 aRing; // angle, radius jitter, height jitter, rand
  varying float vAlpha;
  varying float vFront;
  void main() {
    float a = aRing.x + uSpin * (0.6 + aRing.w * 0.5);
    float R = uScale * (0.66 + aRing.y * 0.1) * (0.6 + 0.4 * uReveal);
    vec3 p = vec3(cos(a) * R, aRing.z * 0.035 * uScale, sin(a) * R);
    float sc = pow(smoothstep(0.02, 1.0, uScroll), 1.4);
    p *= 1.0 + sc * 2.2;
    p.y += sin(a * 3.0 + uTime) * 0.04 * uScale * aRing.w;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vFront = smoothstep(-1.0, 1.0, sin(a));
    gl_PointSize = min((0.8 + aRing.w * 1.6) * uPixelRatio * (10.0 / -mv.z) * (0.8 + vFront * 0.6), 6.0 * uPixelRatio);
    vAlpha = (0.12 + vFront * 0.55) * uReveal * (1.0 - smoothstep(0.5, 0.95, uScroll));
  }
`

const ringFrag = /* glsl */ `
  varying float vAlpha;
  varying float vFront;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    vec3 col = mix(vec3(0.45, 0.52, 0.64), vec3(0.9, 0.94, 1.0), vFront);
    gl_FragColor = vec4(col, smoothstep(0.5, 0.0, r) * vAlpha);
  }
`

export function createHeroScene(container: HTMLElement, opts: { reduced: boolean }): HeroSceneHandle {
  const { reduced } = opts
  const isSmall = window.matchMedia('(max-width: 640px)').matches
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' })
  // start modest and let the frame-time governor below step resolution down on weaker GPUs
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
  renderer.setPixelRatio(pixelRatio)
  // frame-time governor state: frames and real time counted over short windows
  let govFrames = 0
  let govTime = 0
  let govLast = performance.now()
  renderer.setClearColor(0x000000, 0)
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(0, 0, 10)

  // ---------- word particles ----------
  const COUNT = isSmall ? 9000 : 22000
  const { pts } = sampleWord(COUNT)
  const r = rand(42)
  const starts = new Float32Array(COUNT * 3)
  const rnd = new Float32Array(COUNT * 4)
  for (let i = 0; i < COUNT; i++) {
    const theta = r() * Math.PI * 2
    const phi = Math.acos(2 * r() - 1)
    const rad = 7 + r() * 9
    starts[i * 3] = Math.sin(phi) * Math.cos(theta) * rad
    starts[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * rad * 0.7
    starts[i * 3 + 2] = Math.cos(phi) * rad - 6
    rnd[i * 4] = r()
    rnd[i * 4 + 1] = r()
    rnd[i * 4 + 2] = r()
    rnd[i * 4 + 3] = r()
  }
  const wordGeo = new THREE.BufferGeometry()
  wordGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3))
  wordGeo.setAttribute('aStart', new THREE.BufferAttribute(starts, 3))
  wordGeo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4))
  const wordUniforms = {
    uTime: { value: 0 },
    uAssemble: { value: reduced ? 1 : 0 },
    uScroll: { value: 0 },
    uScale: { value: 8 },
    uSize: { value: isSmall ? 2.6 : 2.4 },
    uPixelRatio: { value: pixelRatio },
    uMouse: { value: new THREE.Vector2(99, 99) },
    uMouseStrength: { value: 0 },
    uPulse: { value: new THREE.Vector3(0, 0, -100) },
    uHold: { value: 0 },
    uHoldPos: { value: new THREE.Vector2(0, 0) },
  }
  const wordMat = new THREE.ShaderMaterial({
    uniforms: wordUniforms,
    vertexShader: wordVert,
    fragmentShader: wordFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const word = new THREE.Points(wordGeo, wordMat)
  word.frustumCulled = false
  const wordGroup = new THREE.Group()
  wordGroup.add(word)
  scene.add(wordGroup)

  // ---------- backdrop ----------
  const bgUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uReveal: { value: reduced ? 1 : 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0.5, 0.55) },
    uMouseOn: { value: 0 },
    uHold: { value: 0 },
  }
  const bgMat = new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    vertexShader: bgVert,
    fragmentShader: bgFrag,
    depthTest: false,
    depthWrite: false,
  })
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat)
  bg.frustumCulled = false
  bg.renderOrder = -10
  scene.add(bg)

  // ---------- dust ----------
  const DUST = isSmall ? 500 : 1400
  const dustPos = new Float32Array(DUST * 3)
  const dustRnd = new Float32Array(DUST)
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (r() - 0.5) * 34
    dustPos[i * 3 + 1] = (r() - 0.5) * 20
    dustPos[i * 3 + 2] = r() * 40 - 30
    dustRnd[i] = r()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute('aRand', new THREE.BufferAttribute(dustRnd, 1))
  const dustUniforms = { uTime: { value: 0 }, uScroll: { value: 0 }, uPixelRatio: { value: pixelRatio } }
  const dustMat = new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    vertexShader: dustVert,
    fragmentShader: dustFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  scene.add(dust)

  // ---------- orbit ring ----------
  const RING = isSmall ? 900 : 2200
  const ringAttr = new Float32Array(RING * 4)
  for (let k = 0; k < RING; k++) {
    ringAttr[k * 4] = r() * Math.PI * 2
    ringAttr[k * 4 + 1] = (r() - 0.5) * 2
    ringAttr[k * 4 + 2] = (r() - 0.5) * 2
    ringAttr[k * 4 + 3] = r()
  }
  const ringGeo = new THREE.BufferGeometry()
  ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RING * 3), 3))
  ringGeo.setAttribute('aRing', new THREE.BufferAttribute(ringAttr, 4))
  const ringUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uScale: wordUniforms.uScale,
    uReveal: { value: reduced ? 1 : 0 },
    uPixelRatio: { value: pixelRatio },
    uSpin: { value: 0 },
  }
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    vertexShader: ringVert,
    fragmentShader: ringFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const ringPts = new THREE.Points(ringGeo, ringMat)
  ringPts.frustumCulled = false
  const ringGroup = new THREE.Group()
  ringGroup.rotation.set(1.2, 0, -0.18)
  ringGroup.add(ringPts)
  wordGroup.add(ringGroup)

  // ---------- sizing ----------
  let width = 1
  let height = 1
  const resize = () => {
    width = container.clientWidth || 1
    height = container.clientHeight || 1
    renderer.setSize(width, height, false)
    bgUniforms.uRes.value.set(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const visW = visH * camera.aspect
    // the word spans ~80% of the viewport width, capped so it never feels cramped vertically
    wordUniforms.uScale.value = Math.min(visW * (isSmall ? 0.86 : 0.78), visH * 0.95)
  }
  resize()
  const ro = new ResizeObserver(() => {
    resize()
    kick()
  })
  ro.observe(container)

  // ---------- pointer ----------
  const ndc = new THREE.Vector2(0, 0)
  const smoothNdc = new THREE.Vector2(0, 0)
  const raycaster = new THREE.Raycaster()
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const hit = new THREE.Vector3()
  let pointerInside = false
  let mouseTarget = 0

  const toWorld = (cx: number, cy: number) => {
    const rect = container.getBoundingClientRect()
    ndc.x = ((cx - rect.left) / rect.width) * 2 - 1
    ndc.y = -((cy - rect.top) / rect.height) * 2 + 1
  }
  const onMove = (e: PointerEvent) => {
    toWorld(e.clientX, e.clientY)
    pointerInside = true
    mouseTarget = 1
  }
  const onLeave = () => {
    pointerInside = false
    mouseTarget = 0
  }
  let holding = false
  let holdStart = 0
  let holdAmt = 0
  const pulseAtPointer = () => {
    raycaster.setFromCamera(ndc, camera)
    if (raycaster.ray.intersectPlane(plane, hit)) {
      const local = wordGroup.worldToLocal(hit.clone())
      wordUniforms.uPulse.value.set(local.x, local.y, wordUniforms.uTime.value)
    }
  }
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    toWorld(e.clientX, e.clientY)
    pulseAtPointer()
    holding = true
    holdStart = performance.now()
    kick()
  }
  const onUp = () => {
    if (!holding) return
    holding = false
    // a long hold releases with a second, bigger shockwave as the letters spring back
    if (performance.now() - holdStart > 350) pulseAtPointer()
  }
  if (!reduced) {
    container.addEventListener('pointermove', onMove)
    container.addEventListener('pointerleave', onLeave)
    container.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const bgSpot = new THREE.Vector2(0.5, 0.55)

  // ---------- loop ----------
  let scroll = 0
  let scrollSmooth = 0
  let active = true
  let raf = 0
  const clock = new THREE.Clock()
  let elapsed = 0
  const introStart = 0.15

  const frame = () => {
    raf = 0
    const dt = Math.min(clock.getDelta(), 0.05)
    if (!active || document.hidden) return
    elapsed += dt
    const t = elapsed

    wordUniforms.uTime.value = t
    dustUniforms.uTime.value = t
    ringUniforms.uTime.value = t
    bgUniforms.uTime.value = t

    if (!reduced) {
      // intro assembly (~2.8s)
      wordUniforms.uAssemble.value = Math.min(1, Math.max(0, (t - introStart) / 2.8))
      const wr = Math.min(1, Math.max(0, (t - 0.6) / 2.6))
      ringUniforms.uReveal.value = wr * wr * (3 - 2 * wr)
      // backdrop eases in with a smooth curve rather than a linear ramp
      const br = Math.min(1, Math.max(0, t / 2.4))
      bgUniforms.uReveal.value = br * br * (3 - 2 * br)
    }

    scrollSmooth += (scroll - scrollSmooth) * Math.min(1, dt * 7)
    wordUniforms.uScroll.value = scrollSmooth
    dustUniforms.uScroll.value = scrollSmooth
    ringUniforms.uScroll.value = scrollSmooth
    // hold: ease in slowly (the vortex builds), snap out fast (the release feels like a burst)
    const holdTarget = holding && !reduced ? 1 : 0
    holdAmt += (holdTarget - holdAmt) * Math.min(1, dt * (holding ? 1.6 : 5.5))
    wordUniforms.uHold.value = holdAmt
    wordUniforms.uHoldPos.value.copy(wordUniforms.uMouse.value)
    bgUniforms.uHold.value = holdAmt
    ringUniforms.uSpin.value += dt * (0.12 + holdAmt * 2.4)
    bgUniforms.uScroll.value = scrollSmooth
    bgSpot.lerp(new THREE.Vector2((ndc.x + 1) / 2, (ndc.y + 1) / 2), Math.min(1, dt * 3))
    bgUniforms.uMouse.value.copy(bgSpot)
    bgUniforms.uMouseOn.value += (mouseTarget - bgUniforms.uMouseOn.value) * Math.min(1, dt * 2.5)

    // pointer easing + group tilt for a real 3D parallax
    smoothNdc.lerp(ndc, Math.min(1, dt * 4))
    wordUniforms.uMouseStrength.value += (mouseTarget - wordUniforms.uMouseStrength.value) * Math.min(1, dt * 5)
    if (pointerInside) {
      raycaster.setFromCamera(ndc, camera)
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const local = wordGroup.worldToLocal(hit.clone())
        wordUniforms.uMouse.value.lerp(new THREE.Vector2(local.x, local.y), Math.min(1, dt * 12))
      }
    }
    const idleX = reduced ? 0 : Math.sin(t * 0.35) * 0.06
    const idleY = reduced ? 0 : Math.cos(t * 0.27) * 0.04
    wordGroup.rotation.y = smoothNdc.x * 0.28 + idleX
    wordGroup.rotation.x = -smoothNdc.y * 0.16 + idleY
    wordGroup.position.y = 0.35 + scrollSmooth * 0.6

    // camera dolly + slight drift
    camera.position.z = 10 - scrollSmooth * 3.5
    camera.position.x = smoothNdc.x * 0.35
    camera.position.y = smoothNdc.y * 0.2
    camera.lookAt(0, 0, 0)
    dust.rotation.z = t * 0.01

    renderer.render(scene, camera)

    // adaptive resolution: measure real fps over ~0.5s windows and step the pixel ratio down fast
    // when the GPU can't keep up (big drops when it's really struggling)
    const now = performance.now()
    const real = Math.min(now - govLast, 250)
    govLast = now
    govFrames += 1
    govTime += real
    if (govTime > 500) {
      const fps = (govFrames * 1000) / govTime
      govFrames = 0
      govTime = 0
      if (fps < 50 && pixelRatio > 0.9) {
        pixelRatio = Math.max(0.9, pixelRatio - (fps < 30 ? 0.3 : 0.15))
        renderer.setPixelRatio(pixelRatio)
        wordUniforms.uPixelRatio.value = pixelRatio
        dustUniforms.uPixelRatio.value = pixelRatio
        ringUniforms.uPixelRatio.value = pixelRatio
      }
    }
    if (!reduced || scroll !== scrollSmooth) raf = requestAnimationFrame(frame)
  }

  function kick() {
    if (!raf) {
      clock.getDelta()
      // a resume after a pause must not be measured as one very slow frame
      govLast = performance.now()
      govFrames = 0
      govTime = 0
      raf = requestAnimationFrame(frame)
    }
  }
  const onVisibility = () => {
    if (!document.hidden) kick()
  }
  document.addEventListener('visibilitychange', onVisibility)
  kick()

  return {
    setScroll(p) {
      scroll = p
      kick()
    },
    setActive(a) {
      active = a
      if (a) kick()
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      container.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      wordGeo.dispose()
      wordMat.dispose()
      dustGeo.dispose()
      dustMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      bg.geometry.dispose()
      bgMat.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
