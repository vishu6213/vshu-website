import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { Reveal, SectionHead } from './ui'

type Page = 'blank' | 'login' | 'app' | 'checkout' | 'visual' | 'table' | 'landing'
type LogKind = 'cmd' | 'out' | 'note' | 'shot' | 'json' | 'pass'

interface LogLine {
  id: number
  kind: LogKind
  text: string
  ok?: boolean
  t: number
}

interface Badge {
  id: number
  x: number
  y: number
  text: string
}

interface Sim {
  url: string
  page: Page
  loading: boolean
  refs: boolean
  step: number
  scan: number
  flash: boolean
  design: boolean
  cursor: { x: number; y: number; on: boolean; who: string; click: number }
  log: LogLine[]
  badges: Badge[]
  passed: number
  shots: number
  result: string | null
  t0: number
  t1: number | null
  // login
  email: string
  pass: string
  pressed: string
  // checkout
  seats: number
  coupon: string
  applied: boolean
  // visual regression
  slider: number
  diff: boolean
  // table scrape
  rows: number
  // responsive
  vw: number
  menu: boolean
}

const START: Sim = {
  url: '',
  page: 'blank',
  loading: false,
  refs: false,
  step: -1,
  scan: 0,
  flash: false,
  design: false,
  cursor: { x: 260, y: 180, on: false, who: 'codex', click: 0 },
  log: [],
  badges: [],
  passed: 0,
  shots: 0,
  result: null,
  t0: 0,
  t1: null,
  email: '',
  pass: '',
  pressed: '',
  seats: 3,
  coupon: '',
  applied: false,
  slider: 0,
  diff: false,
  rows: 0,
  vw: 0,
  menu: false,
}

interface Scenario {
  id: 'login' | 'checkout' | 'visual' | 'scrape' | 'responsive'
  label: string
  agent: string
  branch: string
  steps: string[]
  summary: string[]
}

const SCENARIOS: Scenario[] = [
  {
    id: 'login',
    label: 'Login e2e',
    agent: 'codex',
    branch: 'test/login-e2e',
    steps: ['goto', 'snapshot', 'fill', 'click', 'assert', 'screenshot'],
    summary: ['vshu goto --url http://localhost:5173/login', 'vshu snapshot --json', 'vshu fill --element @e1 --value "dev@acme.test"', 'vshu click --element @e3', 'vshu screenshot --json'],
  },
  {
    id: 'checkout',
    label: 'Checkout total',
    agent: 'claude',
    branch: 'test/checkout-total',
    steps: ['goto', 'snapshot', 'click', 'fill', 'apply', 'assert'],
    summary: ['vshu goto --url http://localhost:5173/checkout', 'vshu click --element @e4', 'vshu fill --element @e5 --value "LAUNCH10"', 'vshu click --element @e6'],
  },
  {
    id: 'visual',
    label: 'Visual diff',
    agent: 'gemini',
    branch: 'fix/button-radius',
    steps: ['goto', 'baseline', 'capture', 'diff', 'inspect', 'assert'],
    summary: ['vshu goto --url http://localhost:5173/pricing', 'vshu screenshot --name baseline.png', 'vshu screenshot --name current.png', 'vshu diff baseline.png current.png'],
  },
  {
    id: 'scrape',
    label: 'Scrape → JSON',
    agent: 'opencode',
    branch: 'chore/scrape-plans',
    steps: ['goto', 'snapshot', 'extract', 'json', 'write', 'assert'],
    summary: ['vshu goto --url http://localhost:5173/plans', 'vshu snapshot --json', 'vshu eval --file scrape.js > data/plans.json'],
  },
  {
    id: 'responsive',
    label: 'Responsive',
    agent: 'codex',
    branch: 'test/responsive',
    steps: ['goto', '1280', '768', '390', 'menu', 'assert'],
    summary: ['vshu goto --url http://localhost:5173/', 'vshu viewport 1280x800', 'vshu viewport 768x1024', 'vshu viewport 390x844', 'vshu click --element @e2'],
  },
]

const PLANS = [
  { plan: 'Starter', seats: '1', price: '$9' },
  { plan: 'Team', seats: '5', price: '$29' },
  { plan: 'Pro', seats: '10', price: '$49' },
  { plan: 'Business', seats: '25', price: '$99' },
  { plan: 'Enterprise', seats: '∞', price: 'Custom' },
]

const VW_LABEL: Record<number, string> = { 0: '1280 × 800', 560: '768 × 1024', 270: '390 × 844' }

const money = (n: number) => `$${n.toFixed(2)}`
const checkoutTotal = (seats: number, applied: boolean) => (49 + seats * 12) * (applied ? 0.9 : 1)
const fmtT = (ms: number) => {
  const s = Math.max(0, ms) / 1000
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${(s - m * 60).toFixed(1).padStart(4, '0')}`
}

/** What the panel shows for a scenario when motion is reduced: its finished state. */
function finalFor(i: number): Sim {
  const sc = SCENARIOS[i]
  const log: LogLine[] = sc.summary.map((text, k) => ({ id: k + 1, kind: 'cmd', text, t: 900 * (k + 1) }))
  log.push({ id: 99, kind: 'pass', text: `${sc.label} passed`, t: 900 * (sc.summary.length + 1) })
  const base: Sim = { ...START, step: sc.steps.length, log, passed: 2, shots: 1, result: 'passed', t0: 0, t1: 8400 }
  switch (sc.id) {
    case 'login':
      return { ...base, page: 'app', url: 'localhost:5173/app' }
    case 'checkout':
      return { ...base, page: 'checkout', url: 'localhost:5173/checkout', seats: 4, coupon: 'LAUNCH10', applied: true }
    case 'visual':
      return { ...base, page: 'visual', url: 'localhost:5173/pricing', slider: 55, diff: true, shots: 2 }
    case 'scrape':
      return { ...base, page: 'table', url: 'localhost:5173/plans', rows: PLANS.length }
    case 'responsive':
      return { ...base, page: 'landing', url: 'localhost:5173/', vw: 270 }
  }
}

function Pipeline({ steps, step }: { steps: string[]; step: number }) {
  const pct = step < 0 ? 0 : Math.min(step, steps.length - 1) / (steps.length - 1)
  return (
    <div className="border-b border-line px-4 pt-3.5 pb-4">
      <div className="mb-3 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
        <span>run plan</span>
        <span className="text-dim tabular-nums">
          {Math.max(0, Math.min(step + 1, steps.length))}/{steps.length}
        </span>
      </div>
      <div className="relative">
        <div className="absolute top-[9px] right-[9px] left-[9px] h-px bg-line" />
        <div
          className="absolute top-[9px] left-[9px] h-px bg-gradient-to-r from-accent/40 to-accent-hi shadow-[0_0_8px_rgba(200,215,240,0.6)] transition-[width] duration-700 ease-out"
          style={{ width: `calc((100% - 18px) * ${pct})` }}
        />
        <ol className="relative flex justify-between">
          {steps.map((label, i) => {
            const done = i < step
            const now = i === step
            return (
              <li key={label} className="flex w-[18px] flex-col items-center">
                <span
                  className={`relative grid size-[18px] place-items-center rounded-full border transition-colors duration-300 ${
                    now ? 'border-accent-hi bg-accent-hi/15' : done ? 'border-accent/60 bg-accent/20' : 'border-line bg-black'
                  }`}
                >
                  {now && <span className="absolute inset-0 animate-ping rounded-full border border-accent-hi/60" />}
                  {done ? (
                    <svg viewBox="0 0 10 10" className="size-2 text-accent-hi" aria-hidden="true">
                      <path d="M2 5.2l2 2L8 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className={`size-1.5 rounded-full transition-colors ${now ? 'bg-accent-hi' : 'bg-white/15'}`} />
                  )}
                </span>
                <span
                  className={`mt-1.5 font-mono text-[9px] whitespace-nowrap transition-colors ${
                    now ? 'text-accent-hi' : done ? 'text-dim' : 'text-faint'
                  }`}
                >
                  {label}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

function ShotThumb({ name }: { name: string }) {
  return (
    <div className="my-1.5 flex animate-[ba-fly_0.9s_cubic-bezier(.16,1,.3,1)_both] items-center gap-2.5">
      <div className="relative h-[54px] w-[86px] shrink-0 overflow-hidden rounded-md border border-line-strong bg-[#f4f4f2] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.8)]">
        <div className="absolute inset-y-0 left-0 w-4 border-r border-zinc-200 bg-white" />
        <div className="absolute top-1.5 left-6 h-1 w-10 rounded bg-zinc-800" />
        <div className="absolute top-4 left-6 grid w-[52px] grid-cols-2 gap-1">
          <span className="h-3 rounded-sm border border-zinc-200 bg-white" />
          <span className="h-3 rounded-sm border border-zinc-200 bg-white" />
        </div>
        <div className="absolute right-1.5 bottom-1.5 left-6 h-3 rounded-sm border border-zinc-200 bg-white" />
        <span className="absolute inset-0 animate-[ba-gleam_1.2s_ease-out_0.3s_both] bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      </div>
      <div className="min-w-0 text-[10.5px] leading-4">
        <div className="text-fg">{name}</div>
        <div className="text-faint">1280×800 · attached</div>
      </div>
    </div>
  )
}

function PassCard({ text, ms, passed }: { text: string; ms: number; passed: number }) {
  return (
    <div className="my-2 animate-[ba-fly_0.7s_cubic-bezier(.16,1,.3,1)_both] rounded-lg border border-emerald-400/30 bg-emerald-400/[0.07] px-3 py-2.5 shadow-[0_0_24px_-10px_rgba(52,211,153,0.6)]">
      <div className="flex items-center gap-2 text-emerald-300">
        <span className="grid size-4 place-items-center rounded-full bg-emerald-400 text-[10px] font-bold text-black">✓</span>
        <span className="font-medium">{text}</span>
      </div>
      <div className="mt-1 pl-6 text-[10.5px] text-dim">
        {passed} assertions · {(ms / 1000).toFixed(1)}s · ready for review
      </div>
    </div>
  )
}

interface Hover {
  x: number
  y: number
  w: number
  h: number
  label: string
}

function RefTag({ id, show }: { id: string; show: boolean }) {
  return (
    <span
      className={`absolute -top-2 -right-2 z-10 rounded-[4px] bg-accent-hi px-1 font-mono text-[9.5px] leading-4 font-medium text-black transition-[opacity,transform] duration-300 ${
        show ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
      }`}
    >
      {id}
    </span>
  )
}

function Field({ k, label, value, refId, showRef, focus }: {
  k: string
  label: string
  value: string
  refId: string
  showRef: boolean
  focus: boolean
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] text-zinc-500">{label}</div>
      <div
        data-k={k}
        className={`relative flex h-8 items-center rounded-md border bg-white px-2.5 text-[12px] text-zinc-900 transition-colors ${
          focus ? 'border-zinc-900 ring-2 ring-zinc-900/10' : 'border-zinc-300'
        }`}
      >
        <RefTag id={refId} show={showRef} />
        {value}
        {focus && <span className="ml-px h-3.5 w-px animate-blink bg-zinc-900" />}
      </div>
    </div>
  )
}

function Cursor({ c }: { c: Sim['cursor'] }) {
  return (
    <div
      className={`pointer-events-none absolute top-0 left-0 z-30 transition-[transform,opacity] duration-[750ms] ease-[cubic-bezier(.45,.05,.2,1)] ${
        c.on ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transform: `translate3d(${c.x}px, ${c.y}px, 0)` }}
      aria-hidden="true"
    >
      {c.click > 0 && (
        <span key={c.click} className="absolute -top-3 -left-3 size-6 animate-ping rounded-full bg-black/25 [animation-iteration-count:1]" />
      )}
      <svg width="18" height="20" viewBox="0 0 18 20" className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">
        <path d="M1 1l6.2 17 2.4-7.1L16.7 8.4 1 1z" fill="#0b0b0c" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
      <span className="absolute top-4 left-3.5 rounded-full bg-[#0b0b0c] px-2 py-0.5 font-mono text-[10px] whitespace-nowrap text-white ring-1 ring-white/30">
        {c.who}
      </span>
    </div>
  )
}

function Frame({ children, url, loading, design, onDesign }: {
  children: ReactNode
  url: string
  loading: boolean
  design: boolean
  onDesign: () => void
}) {
  return (
    <>
      <div className="flex h-11 items-center gap-3 border-b border-line px-3.5">
        <div className="flex gap-1.5 text-faint" aria-hidden="true">
          <span className="font-mono text-[13px]">‹</span>
          <span className="font-mono text-[13px]">›</span>
        </div>
        <div className="relative flex h-7 min-w-0 flex-1 items-center overflow-hidden rounded-full border border-line bg-black/60 px-3 font-mono text-[11.5px] text-fg">
          <span className="text-faint">http://</span>
          <span className="truncate">{url}</span>
          <span
            className={`absolute bottom-0 left-0 h-px bg-accent-hi transition-[width,opacity] ease-out ${
              loading ? 'w-full opacity-100 duration-700' : 'w-0 opacity-0 duration-200'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={onDesign}
          aria-pressed={design}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] transition-[color,border-color,background-color,box-shadow] duration-300 ${
            design
              ? 'border-[#3b82f6]/70 bg-[#3b82f6]/15 text-[#93c5fd] shadow-[0_0_18px_-4px_rgba(59,130,246,0.7)]'
              : 'border-line text-dim hover:border-line-strong hover:text-fg'
          }`}
        >
          <span className={`size-1.5 rounded-full transition-colors ${design ? 'animate-pulse-dot bg-[#3b82f6]' : 'bg-white/25'}`} />
          Design Mode
          <span className="hidden text-faint sm:inline">{design ? 'on' : 'off'}</span>
        </button>
      </div>
      {children}
    </>
  )
}

/* ------------------------------------------------------------------ mock pages */

function AcmeBar({ title, right }: { title?: string; right?: ReactNode }) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-4">
      <span className="size-4 rounded bg-zinc-900" />
      <span className="text-[12px] font-semibold text-zinc-900">acme</span>
      {title && <span className="text-[12px] text-zinc-400">/ {title}</span>}
      <span className="ml-auto flex items-center gap-2">{right ?? <><span className="h-2 w-10 rounded bg-zinc-200" /><span className="h-2 w-10 rounded bg-zinc-200" /></>}</span>
    </div>
  )
}

function LoginPage({ sim, focus }: { sim: Sim; focus: (k: 'email' | 'pass') => boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <AcmeBar />
      <div className="grid flex-1 place-items-center px-4">
        <div className="w-full max-w-[290px] rounded-xl border border-zinc-200 bg-white p-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)]">
          <div className="text-[15px] font-semibold text-zinc-900">Sign in to acme</div>
          <div className="mt-1 mb-4 h-2 w-32 rounded bg-zinc-100" />
          <div className="grid gap-3">
            <Field k="email" label="Email" value={sim.email} refId="@e1" showRef={sim.refs} focus={focus('email')} />
            <Field k="pass" label="Password" value={sim.pass} refId="@e2" showRef={sim.refs} focus={focus('pass')} />
            <div className="relative mt-1">
              <RefTag id="@e3" show={sim.refs} />
              <div
                data-k="signin"
                className={`grid h-8 place-items-center rounded-md bg-zinc-900 text-[12px] font-medium text-white transition-transform duration-150 ${
                  sim.pressed === 'signin' ? 'scale-[0.97] bg-zinc-700' : ''
                }`}
              >
                Sign in
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AppPage({ sim, userDesign }: { sim: Sim; userDesign: boolean }) {
  return (
    <div className="line-in absolute inset-0 flex">
      <div data-el="nav.sidebar" className="hidden w-36 shrink-0 flex-col gap-2.5 border-r border-zinc-200 bg-white p-4 sm:flex">
        <span className="mb-2 flex items-center gap-2">
          <span className="size-4 rounded bg-zinc-900" />
          <span className="text-[12px] font-semibold text-zinc-900">acme</span>
        </span>
        {[70, 55, 62, 48].map((w) => (
          <span key={w} className="h-2 rounded bg-zinc-200" style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="flex-1 p-3.5 sm:p-5">
        <div data-el="h1.greeting" data-k="greet" className="w-max text-[16px] font-semibold text-zinc-900">
          Good morning, dev
        </div>
        <div className="mt-1.5 h-2 w-40 rounded bg-zinc-200" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[0, 1].map((k) => (
            <div key={k} data-el={k ? 'div.stat-card:last' : 'div.stat-card:first'} className="rounded-lg border border-zinc-200 bg-white p-3">
              <div className="h-2 w-12 rounded bg-zinc-200" />
              <div className="mt-2 h-4 w-16 rounded bg-zinc-800" />
            </div>
          ))}
        </div>
        <div data-el="section.plan" className="mt-3 flex items-center justify-between rounded-lg border border-zinc-200 bg-white p-3">
          <div>
            <div className="text-[12px] font-medium text-zinc-900">Free plan</div>
            <div className="mt-1 h-2 w-24 rounded bg-zinc-200" />
          </div>
          <div className="relative">
            <div
              data-el="button.upgrade"
              data-k="upgrade"
              className={`rounded-md bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-white ${
                sim.design && !userDesign ? 'outline-2 outline-offset-2 outline-[#3b82f6]' : ''
              }`}
            >
              Upgrade
            </div>
            {sim.design && !userDesign && (
              <div className="line-in absolute right-0 bottom-full mb-3 w-max max-w-[210px] rounded-md bg-[#0b0b0c] px-2.5 py-1.5 font-mono text-[10px] leading-4 text-white shadow-lg sm:max-w-none">
                <div className="text-accent-hi">button.upgrade</div>
                <div className="text-zinc-400">13px / 500 · pad 8 14 · #18181b</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function CheckoutPage({ sim }: { sim: Sim }) {
  const sub = 49 + sim.seats * 12
  const total = checkoutTotal(sim.seats, sim.applied)
  return (
    <div className="line-in absolute inset-0 flex flex-col">
      <AcmeBar title="checkout" />
      <div className="grid flex-1 place-items-center px-4">
        <div className="w-full max-w-[360px] rounded-xl border border-zinc-200 bg-white p-4 text-[12px] text-zinc-800 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)] sm:p-5">
          <div className="mb-3 text-[14px] font-semibold text-zinc-900">Your order</div>
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
            <span>Pro plan · monthly</span>
            <span className="tabular-nums">$49.00</span>
          </div>
          <div className="flex items-center justify-between border-b border-zinc-100 py-2.5">
            <span className="flex items-center gap-2">
              Seats
              <span data-k="seats" className="relative flex items-center overflow-hidden rounded-md border border-zinc-300">
                <span className="grid h-6 w-6 place-items-center text-zinc-400">−</span>
                <span key={sim.seats} className="line-in w-6 text-center font-medium tabular-nums">{sim.seats}</span>
                <span
                  data-k="plus"
                  className={`relative grid h-6 w-6 place-items-center transition-colors ${sim.pressed === 'plus' ? 'bg-zinc-200' : ''}`}
                >
                  +
                </span>
              </span>
              <RefTagInline id="@e4" show={sim.refs} />
              <span className="text-zinc-400">× $12</span>
            </span>
            <span className="tabular-nums">{money(sim.seats * 12)}</span>
          </div>
          <div className="flex items-center gap-2 border-b border-zinc-100 py-2.5">
            <div
              data-k="coupon"
              className={`relative flex h-7 flex-1 items-center rounded-md border px-2 font-mono text-[11px] ${
                sim.coupon && !sim.applied ? 'border-zinc-900' : 'border-zinc-300'
              } ${sim.applied ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : ''}`}
            >
              <RefTag id="@e5" show={sim.refs} />
              {sim.coupon || <span className="font-sans text-zinc-400">Coupon code</span>}
            </div>
            <div
              data-k="apply"
              className={`relative grid h-7 place-items-center rounded-md bg-zinc-900 px-3 text-[11px] font-medium text-white transition-transform ${
                sim.pressed === 'apply' ? 'scale-95' : ''
              }`}
            >
              <RefTag id="@e6" show={sim.refs} />
              Apply
            </div>
          </div>
          <div className="space-y-1 pt-2.5 text-zinc-500">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{money(sub)}</span>
            </div>
            <div className={`flex justify-between text-emerald-600 transition-opacity ${sim.applied ? 'opacity-100' : 'opacity-0'}`}>
              <span>LAUNCH10 · −10%</span>
              <span className="tabular-nums">−{money(sub * 0.1)}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-zinc-200 pt-2.5">
            <span className="text-[13px] font-semibold text-zinc-900">Total</span>
            <span data-k="total" key={total} className="line-in relative text-[15px] font-semibold text-zinc-900 tabular-nums">
              {money(total)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function RefTagInline({ id, show }: { id: string; show: boolean }) {
  return (
    <span
      className={`rounded-[4px] bg-accent-hi px-1 font-mono text-[9px] leading-4 font-medium text-black transition-opacity duration-300 ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {id}
    </span>
  )
}

function PricingCard({ current }: { current: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col bg-[#f4f4f2]">
      <AcmeBar title="pricing" />
      <div className="grid flex-1 place-items-center px-4">
        <div className="flex w-full max-w-[420px] gap-3">
          {[0, 1].map((k) => (
            <div key={k} className={`flex-1 rounded-xl border bg-white p-4 ${k === 1 ? 'border-zinc-900' : 'border-zinc-200'}`}>
              <div className="text-[12px] font-medium text-zinc-500">{k ? 'Pro' : 'Starter'}</div>
              <div
                data-k={k ? 'price' : undefined}
                className={`mt-1 text-[22px] font-semibold tracking-tight ${current && k ? 'text-indigo-600' : 'text-zinc-900'}`}
              >
                {k ? '$49' : '$9'}
                <span className="text-[11px] font-normal text-zinc-400">/mo</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {[80, 64, 72].map((w) => (
                  <div key={w} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-zinc-300" />
                    <span className="h-1.5 rounded bg-zinc-200" style={{ width: `${w}%` }} />
                  </div>
                ))}
              </div>
              <div
                data-k={k ? 'cta' : undefined}
                className={`mt-4 grid h-8 place-items-center text-[11.5px] font-medium ${
                  k ? 'bg-zinc-900 text-white' : 'border border-zinc-300 text-zinc-800'
                } ${current && k ? 'rounded-full' : 'rounded-md'}`}
              >
                {k ? 'Start trial' : 'Choose'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function VisualPage({ sim }: { sim: Sim }) {
  return (
    <div className="line-in absolute inset-0">
      <PricingCard current={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - sim.slider}% 0 0)`, transition: 'clip-path 0.7s cubic-bezier(.45,.05,.2,1)' }}>
        <PricingCard current />
      </div>
      {sim.slider > 0 && sim.slider < 100 && (
        <div
          className="absolute inset-y-0 z-10 w-px bg-[#3b82f6] transition-[left] duration-700 ease-[cubic-bezier(.45,.05,.2,1)]"
          style={{ left: `${sim.slider}%` }}
        >
          <span data-k="handle" className="absolute top-1/2 left-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#3b82f6] text-[10px] text-white shadow-lg">
            ⇆
          </span>
        </div>
      )}
      {sim.slider > 0 && (
        <>
          <span className="absolute bottom-3 left-3 z-10 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] text-white">current</span>
          <span className="absolute right-3 bottom-3 z-10 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] text-white">baseline</span>
        </>
      )}
      {sim.diff && <DiffBoxes />}
    </div>
  )
}

/** Magenta regions marking where the two screenshots differ. Positioned against the Pro card. */
function DiffBoxes() {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center px-4 pt-11" aria-hidden="true">
      <div className="flex w-full max-w-[420px] gap-3">
        <div className="flex-1" />
        <div className="relative flex-1 p-4">
          <span className="absolute top-[34px] left-3 h-9 w-[60px] animate-pulse rounded border-2 border-dashed border-fuchsia-500 bg-fuchsia-500/10" />
          <span className="absolute right-3 bottom-3 left-3 h-9 animate-pulse rounded border-2 border-dashed border-fuchsia-500 bg-fuchsia-500/10" />
        </div>
      </div>
    </div>
  )
}

function TablePage({ sim }: { sim: Sim }) {
  return (
    <div className="line-in absolute inset-0 flex flex-col">
      <AcmeBar title="plans" />
      <div className="flex-1 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-[14px] font-semibold text-zinc-900">Plans</span>
          <RefTagInline id="@e8 table" show={sim.refs} />
        </div>
        <div data-k="table" className="overflow-hidden rounded-lg border border-zinc-200 bg-white text-[12px]">
          <div className="grid grid-cols-[1.4fr_1fr_1fr_24px] border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-[10.5px] font-medium tracking-wide text-zinc-500 uppercase">
            <span>Plan</span>
            <span>Seats</span>
            <span>Price</span>
            <span />
          </div>
          {PLANS.map((p, i) => {
            const got = i < sim.rows
            const now = i === sim.rows - 1
            return (
              <div
                key={p.plan}
                data-k={`row-${i}`}
                className={`grid grid-cols-[1.4fr_1fr_1fr_24px] items-center border-b border-zinc-100 px-3 py-2 transition-colors duration-300 last:border-0 ${
                  now ? 'bg-[#3b82f6]/12 outline-1 -outline-offset-1 outline-[#3b82f6]' : got ? 'bg-[#3b82f6]/[0.05]' : ''
                }`}
              >
                <span className="font-medium text-zinc-900">{p.plan}</span>
                <span className="text-zinc-600 tabular-nums">{p.seats}</span>
                <span className="text-zinc-900 tabular-nums">{p.price}</span>
                <span className={`text-[#3b82f6] transition-opacity ${got ? 'opacity-100' : 'opacity-0'}`}>✓</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function LandingPage({ sim }: { sim: Sim }) {
  const vw = sim.vw
  const compact = vw > 0 && vw < 400
  const cols = vw === 0 ? 3 : vw >= 500 ? 2 : 1
  return (
    <div className="line-in absolute inset-0 flex flex-col items-center bg-[#e7e7e4] p-0">
      {vw > 0 && (
        <span key={vw} className="line-in mt-2 mb-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] text-white">
          {VW_LABEL[vw]}
        </span>
      )}
      <div
        data-k="viewport"
        className={`relative flex min-h-0 max-w-full flex-1 flex-col overflow-hidden bg-[#f4f4f2] transition-[width,border-radius] duration-700 ease-[cubic-bezier(.45,.05,.2,1)] ${
          vw > 0 ? 'rounded-t-xl border border-b-0 border-zinc-300 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.3)]' : ''
        }`}
        style={{ width: vw === 0 ? '100%' : `${vw}px` }}
      >
        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-3.5">
          <span className="size-4 rounded bg-zinc-900" />
          <span className="text-[12px] font-semibold text-zinc-900">acme</span>
          {compact ? (
            <span data-k="menu" className={`relative ml-auto grid size-7 place-items-center rounded-md transition-colors ${sim.menu ? 'bg-zinc-200' : ''}`}>
              <RefTag id="@e2" show={sim.refs} />
              <span className="flex flex-col gap-[3px]">
                <span className="h-px w-3.5 bg-zinc-900" />
                <span className="h-px w-3.5 bg-zinc-900" />
                <span className="h-px w-3.5 bg-zinc-900" />
              </span>
            </span>
          ) : (
            <span className="ml-auto flex items-center gap-3 text-[11px] text-zinc-500">
              <span>Product</span>
              <span>Pricing</span>
              <span>Docs</span>
              <span className="rounded-md bg-zinc-900 px-2.5 py-1 text-white">Sign up</span>
            </span>
          )}
        </div>
        <div className="relative flex-1 overflow-hidden p-3.5">
          <div data-k="hero" className={`font-semibold tracking-tight text-zinc-900 ${compact ? 'text-[16px]' : 'text-[20px]'}`}>
            Ship faster with acme
          </div>
          <div className="mt-1.5 h-2 w-2/3 rounded bg-zinc-200" />
          <div className="mt-4 grid gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {[0, 1, 2].map((k) => (
              <div key={k} className="rounded-lg border border-zinc-200 bg-white p-2.5">
                <div className="size-5 rounded bg-zinc-200" />
                <div className="mt-2 h-1.5 w-3/4 rounded bg-zinc-200" />
                <div className="mt-1 h-1.5 w-1/2 rounded bg-zinc-100" />
              </div>
            ))}
          </div>
          {compact && (
            <div
              data-k="sheet"
              className={`absolute inset-x-0 top-0 z-10 border-b border-zinc-200 bg-white px-3.5 py-3 text-[12px] text-zinc-800 shadow-lg transition-[transform,opacity] duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${
                sim.menu ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
              }`}
            >
              {['Product', 'Pricing', 'Docs'].map((l) => (
                <div key={l} className="border-b border-zinc-100 py-1.5 last:border-0">
                  {l}
                </div>
              ))}
              <div className="mt-2 grid h-7 place-items-center rounded-md bg-zinc-900 text-[11px] text-white">Sign up</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ section */

export function BrowserAgent() {
  const sectionRef = useRef<HTMLDivElement>(null)
  const glass = useSpecular<HTMLDivElement>()
  const pageRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const inView = useInView(sectionRef)
  const reduced = useReduced()
  const [scn, setScn] = useState(0)
  const scnRef = useRef(0)
  const [sim, setSim] = useState<Sim>(() => (reduced ? finalFor(0) : START))
  const idRef = useRef(100)
  const [restarting, setRestarting] = useState(false)
  const [userDesign, setUserDesign] = useState(false)
  const [hover, setHover] = useState<Hover | null>(null)
  const [toast, setToast] = useState<{ id: number; label: string } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const [now, setNow] = useState(0)

  // duration ticker for the stats strip
  useEffect(() => {
    if (!inView || reduced) return
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [inView, reduced])

  // keep the newest log line in view
  const lastLog = sim.log.length ? sim.log[sim.log.length - 1].id : 0
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' })
  }, [lastLog, reduced])

  const scenario = SCENARIOS[scn]

  const selectScenario = (i: number) => {
    scnRef.current = i
    setScn(i)
    setUserDesign(false)
    setHover(null)
    setToast(null)
    if (reduced) {
      setSim(finalFor(i))
      return
    }
    setSim((s) => ({ ...START, cursor: { ...s.cursor, on: false } }))
    setRestarting(true)
    window.setTimeout(() => setRestarting(false), 60)
  }

  const toggleDesign = () => {
    if (userDesign) {
      setUserDesign(false)
      setHover(null)
      setToast(null)
      return
    }
    setUserDesign(true)
    const id = ++idRef.current
    setSim((s) => ({
      ...s,
      page: 'app',
      url: 'localhost:5173/app',
      loading: false,
      refs: false,
      flash: false,
      design: false,
      badges: [],
      cursor: { ...s.cursor, on: false },
      log: [...s.log, { id, kind: 'note' as const, text: '# Design Mode on · hover the page, click to send', t: s.log.length ? s.log[s.log.length - 1].t : 0 }].slice(-40),
    }))
  }

  const pick = (e: ReactPointerEvent<HTMLDivElement>): Hover | null => {
    const page = pageRef.current
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-el]')
    if (!page || !el || !page.contains(el)) return null
    const p = page.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height, label: el.dataset.el ?? 'div' }
  }
  const onPageMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (userDesign) setHover(pick(e))
  }
  const onPageClick = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!userDesign) return
    const h = pick(e)
    if (!h) return
    const id = ++idRef.current
    const id2 = ++idRef.current
    setToast({ id, label: h.label })
    setSim((s) => {
      const t = s.log.length ? s.log[s.log.length - 1].t : 0
      return {
        ...s,
        log: [
          ...s.log,
          { id, kind: 'note' as const, text: `# you picked ${h.label}`, t },
          { id: id2, kind: 'out' as const, text: '→ DOM, computed CSS and crop sent to codex', ok: true, t },
        ].slice(-40),
      }
    })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  useLoop(inView, !reduced && !userDesign && !restarting, async ({ sleep }) => {
    const cur = scnRef.current
    const sc = SCENARIOS[cur]
    const who = sc.agent
    const set = (patch: Partial<Sim>) => setSim((s) => ({ ...s, ...patch }))
    const log = (kind: LogKind, text: string, ok?: boolean) => {
      const at = Date.now()
      const id = ++idRef.current
      setSim((s) => ({ ...s, log: [...s.log, { id, kind, text, ok, t: at - s.t0 }].slice(-40) }))
    }
    const el = (k: string) => pageRef.current?.querySelector<HTMLElement>(`[data-k="${k}"]`) ?? null
    const rel = (k: string) => {
      const page = pageRef.current
      const e = el(k)
      if (!page || !e) return null
      const p = page.getBoundingClientRect()
      const r = e.getBoundingClientRect()
      return { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height }
    }
    const moveXY = async (x: number, y: number, ms = 820) => {
      setSim((s) => ({ ...s, cursor: { ...s.cursor, on: true, who, x, y } }))
      await sleep(ms)
    }
    const moveTo = async (k: string) => {
      const r = rel(k)
      if (r) await moveXY(r.x + r.w * 0.62, r.y + r.h * 0.55)
    }
    const click = () => setSim((s) => ({ ...s, cursor: { ...s.cursor, click: s.cursor.click + 1 } }))
    const press = async (k: string) => {
      click()
      set({ pressed: k })
      await sleep(200)
      set({ pressed: '' })
    }
    const type = async (key: 'email' | 'pass' | 'coupon', text: string) => {
      for (let i = 1; i <= text.length; i++) {
        set({ [key]: text.slice(0, i) })
        await sleep(55)
      }
    }
    const step = (i: number) => set({ step: i })
    const goto = async (path: string, page: Page) => {
      log('cmd', `vshu goto --url http://localhost:5173${path}`)
      const url = `localhost:5173${path}`
      for (let i = 1; i <= url.length; i += 2) {
        set({ url: url.slice(0, i + 1) })
        await sleep(36)
      }
      set({ url, loading: true })
      await sleep(600)
      set({ loading: false, page })
      log('out', `✓ 200 · ${path}`, true)
      await sleep(700)
    }
    const snapshot = async (lines: string[]) => {
      set({ scan: Date.now() })
      log('cmd', 'vshu snapshot --json')
      await sleep(900)
      set({ refs: true })
      for (const l of lines) {
        log('out', l)
        await sleep(170)
      }
      await sleep(700)
    }
    const assert = async (k: string, text: string) => {
      const r = rel(k)
      const id = ++idRef.current
      if (r) {
        const page = pageRef.current?.getBoundingClientRect()
        const x = Math.min(Math.max(r.x + r.w, 70), (page?.width ?? 600) - 70)
        const y = Math.max(r.y, 16)
        setSim((s) => ({ ...s, badges: [...s.badges, { id, x, y, text }] }))
      }
      setSim((s) => ({ ...s, passed: s.passed + 1 }))
      log('out', `✓ assert ${text}`, true)
      await sleep(800)
    }
    const shot = async (name: string) => {
      log('cmd', `vshu screenshot --name ${name}`)
      await sleep(280)
      set({ flash: true })
      await sleep(150)
      set({ flash: false })
      setSim((s) => ({ ...s, shots: s.shots + 1 }))
      log('shot', name)
      await sleep(700)
    }

    // ---- reset
    const t0 = Date.now()
    setSim((s) => ({ ...START, t0, cursor: { ...s.cursor, on: false, who } }))
    setNow(t0)
    await sleep(600)
    log('note', `# ${who} · ${sc.label.toLowerCase()} on ${sc.branch}`)
    await sleep(400)

    if (sc.id === 'login') {
      step(0)
      await goto('/login', 'login')
      step(1)
      await snapshot(['@e1 textbox "Email"', '@e2 textbox "Password"', '@e3 button "Sign in"'])
      step(2)
      log('cmd', 'vshu fill --element @e1 --value "dev@acme.test"')
      await moveTo('email')
      click()
      await type('email', 'dev@acme.test')
      await sleep(300)
      log('cmd', 'vshu fill --element @e2 --value "********"')
      await moveTo('pass')
      click()
      await type('pass', '••••••••')
      await sleep(300)
      step(3)
      log('cmd', 'vshu click --element @e3')
      await moveTo('signin')
      await press('signin')
      set({ loading: true, refs: false })
      await sleep(600)
      set({ loading: false, page: 'app', url: 'localhost:5173/app' })
      log('out', '✓ navigated → /app', true)
      await sleep(800)
      step(4)
      log('cmd', 'vshu eval "location.pathname"')
      await sleep(400)
      log('out', '"/app"')
      await assert('greet', 'h1 has "Good morning"')
      await assert('upgrade', 'plan = Free')
      step(5)
      set({ cursor: { ...START.cursor, on: false, who } })
      await shot('app.png')
    } else if (sc.id === 'checkout') {
      step(0)
      await goto('/checkout', 'checkout')
      step(1)
      await snapshot(['@e4 button "+ seat"', '@e5 textbox "Coupon"', '@e6 button "Apply"', '@e7 text "Total" = "$85.00"'])
      step(2)
      log('cmd', 'vshu click --element @e4')
      await moveTo('plus')
      await press('plus')
      set({ seats: 4 })
      log('out', 'total → $97.00')
      await sleep(700)
      step(3)
      log('cmd', 'vshu fill --element @e5 --value "LAUNCH10"')
      await moveTo('coupon')
      click()
      await type('coupon', 'LAUNCH10')
      await sleep(300)
      step(4)
      log('cmd', 'vshu click --element @e6')
      await moveTo('apply')
      await press('apply')
      set({ applied: true })
      log('out', '✓ coupon LAUNCH10 · −10%', true)
      await sleep(800)
      step(5)
      set({ cursor: { ...START.cursor, on: false, who } })
      await assert('seats', 'seats = 4')
      await assert('total', `total = ${money(checkoutTotal(4, true))}`)
    } else if (sc.id === 'visual') {
      step(0)
      await goto('/pricing', 'visual')
      step(1)
      await shot('baseline.png')
      log('note', '# checkout fix/button-radius · rebuild')
      await sleep(700)
      step(2)
      await shot('current.png')
      for (const v of [35, 70, 100]) {
        set({ slider: v })
        await sleep(380)
      }
      step(3)
      log('cmd', 'vshu diff baseline.png current.png --threshold 1%')
      await sleep(700)
      set({ diff: true })
      log('out', '2 regions changed · 0.62% of pixels')
      log('out', '  .cta  border-radius 6px → 999px')
      log('out', '  .price color #18181b → #4f46e5')
      await sleep(900)
      step(4)
      set({ slider: 50 })
      await sleep(700)
      const page = pageRef.current?.getBoundingClientRect()
      const w = page?.width ?? 600
      const h = page?.height ?? 400
      await moveXY(w * 0.5, h * 0.5, 600)
      for (const v of [78, 30, 62]) {
        click()
        set({ slider: v })
        await moveXY((w * v) / 100, h * 0.5, 760)
      }
      step(5)
      set({ cursor: { ...START.cursor, on: false, who } })
      await assert('cta', 'diff 0.62% ≤ 1%')
      await assert('price', 'intended: brand color')
    } else if (sc.id === 'scrape') {
      step(0)
      await goto('/plans', 'table')
      step(1)
      await snapshot(['@e8 table "Plans" · 5 rows × 3 cols'])
      step(2)
      log('cmd', 'vshu eval --file scrape.js')
      await sleep(400)
      log('json', '[')
      for (let i = 0; i < PLANS.length; i++) {
        await moveTo(`row-${i}`)
        set({ rows: i + 1 })
        const p = PLANS[i]
        const price = p.price.startsWith('$') ? p.price.slice(1) : 'null'
        const seats = p.seats === '∞' ? 'null' : p.seats
        log('json', `  { "plan": "${p.plan}", "seats": ${seats}, "price": ${price} }${i < PLANS.length - 1 ? ',' : ''}`)
        await sleep(260)
      }
      log('json', ']')
      step(3)
      set({ cursor: { ...START.cursor, on: false, who } })
      log('out', '✓ 5 objects · 284 bytes', true)
      await sleep(700)
      step(4)
      log('cmd', 'write data/plans.json')
      await sleep(500)
      log('out', '✓ data/plans.json (+7 lines)', true)
      await sleep(600)
      step(5)
      await assert('table', 'schema ok · 5 rows')
    } else {
      step(0)
      await goto('/', 'landing')
      step(1)
      log('cmd', 'vshu viewport 1280x800')
      await sleep(600)
      log('out', '✓ grid: 3 columns · nav: inline', true)
      await assert('hero', 'no overflow @1280')
      set({ badges: [] })
      step(2)
      log('cmd', 'vshu viewport 768x1024')
      set({ vw: 560 })
      await sleep(1100)
      log('out', '✓ grid: 2 columns', true)
      await sleep(600)
      step(3)
      log('cmd', 'vshu viewport 390x844')
      set({ vw: 270 })
      await sleep(1100)
      log('out', '✓ nav collapsed → menu button', true)
      await sleep(400)
      await snapshot(['@e2 button "Open menu"'])
      step(4)
      log('cmd', 'vshu click --element @e2')
      await moveTo('menu')
      click()
      set({ menu: true })
      await sleep(700)
      log('out', '✓ menu sheet visible', true)
      step(5)
      set({ cursor: { ...START.cursor, on: false, who } })
      await assert('sheet', 'menu opens @390')
      await shot('mobile-390.png')
    }

    // ---- result
    const done = Date.now()
    const id = ++idRef.current
    setSim((s) => ({
      ...s,
      step: sc.steps.length,
      result: 'passed',
      t1: done,
      log: [...s.log, { id, kind: 'pass' as const, text: `${sc.label} passed`, t: done - s.t0 }].slice(-40),
    }))
    await sleep(3400)

    // auto-advance to the next scenario
    const next = (cur + 1) % SCENARIOS.length
    scnRef.current = next
    setScn(next)
    await sleep(200)
  })

  const focus = (k: 'email' | 'pass') =>
    sim.page === 'login' && !reduced && sim.cursor.on && (k === 'email' ? sim.email.length > 0 && sim.pass === '' : sim.pass.length > 0)

  const elapsed = sim.t1 !== null ? sim.t1 - sim.t0 : sim.t0 > 0 ? Math.max(0, now - sim.t0) : 0
  const progress = Math.max(0, Math.min(1, (sim.step + 1) / (scenario.steps.length + 1)))

  return (
    <section id="browser" className="relative py-16 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SectionHead
          index="03"
          label="Built-in browser"
          title={
            <>
              A browser the agent <span className="chrome">can actually click.</span>
            </>
          }
          lede="Every worktree gets its own Chromium pane. Agents drive it from the vshu CLI: go to a URL, read the page as element refs, fill, click, assert, screenshot, diff. You can point at things too. Design Mode drops an element's DOM, styles and a crop straight into the chat."
        />

        <div ref={sectionRef}>
          {/* scenario tabs */}
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Automation scenarios">
            {SCENARIOS.map((s, i) => {
              const on = i === scn
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => selectScenario(i)}
                  className={`relative shrink-0 cursor-pointer overflow-hidden rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-[color,border-color,background-color] duration-300 ${
                    on ? 'border-line-strong bg-white/[0.06] text-fg' : 'border-line text-faint hover:border-line-strong hover:text-dim'
                  }`}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span className={`size-1.5 rounded-full ${on ? (sim.result ? 'bg-emerald-400' : 'animate-pulse-dot bg-accent-hi') : 'bg-white/20'}`} />
                    {s.label}
                    <span className="hidden text-faint sm:inline">· {s.agent}</span>
                  </span>
                  {on && !reduced && (
                    <span
                      className="absolute bottom-0 left-0 h-px bg-accent-hi shadow-[0_0_8px_rgba(200,215,240,0.8)] transition-[width] duration-700 ease-out"
                      style={{ width: `${progress * 100}%` }}
                    />
                  )}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div ref={glass} className="glass overflow-hidden lg:col-span-8">
              <Frame url={sim.url} loading={sim.loading} design={userDesign} onDesign={toggleDesign}>
                <div
                  ref={pageRef}
                  onPointerMove={onPageMove}
                  onPointerLeave={() => setHover(null)}
                  onPointerDown={onPageClick}
                  className={`relative h-[360px] overflow-hidden bg-[#f4f4f2] sm:h-[440px] ${userDesign ? 'cursor-crosshair' : ''}`}
                >
                  {sim.page === 'blank' && (
                    <div className="absolute inset-0 grid place-items-center bg-[#f4f4f2] font-mono text-[11px] text-zinc-400">
                      about:blank
                    </div>
                  )}
                  {sim.page === 'login' && <LoginPage sim={sim} focus={focus} />}
                  {sim.page === 'app' && <AppPage sim={sim} userDesign={userDesign} />}
                  {sim.page === 'checkout' && <CheckoutPage sim={sim} />}
                  {sim.page === 'visual' && <VisualPage sim={sim} />}
                  {sim.page === 'table' && <TablePage sim={sim} />}
                  {sim.page === 'landing' && <LandingPage sim={sim} />}

                  {!userDesign &&
                    sim.badges.map((b) => (
                      <span
                        key={b.id}
                        className="pointer-events-none absolute z-30 flex animate-[ba-pop_0.5s_cubic-bezier(.16,1,.3,1)_both] items-center gap-1.5 rounded-full bg-emerald-500 py-1 pr-2.5 pl-1 font-mono text-[10px] whitespace-nowrap text-white shadow-[0_8px_22px_-6px_rgba(16,185,129,0.7)] ring-2 ring-white"
                        style={{ left: b.x, top: b.y }}
                      >
                        <span className="grid size-4 place-items-center rounded-full bg-white text-[9px] font-bold text-emerald-600">✓</span>
                        {b.text}
                      </span>
                    ))}

                  {sim.result && !userDesign && (
                    <div className="pointer-events-none absolute top-3 right-3 z-40 flex animate-[ba-fly_0.7s_cubic-bezier(.16,1,.3,1)_both] items-center gap-2 rounded-xl bg-[#0b0b0c]/90 px-3 py-2 font-mono text-[10.5px] text-white shadow-[0_14px_40px_-10px_rgba(0,0,0,0.7)] ring-1 ring-emerald-400/40 backdrop-blur">
                      <span className="grid size-5 place-items-center rounded-full bg-emerald-400 text-[11px] font-bold text-black">✓</span>
                      <span>
                        <span className="block text-emerald-300">test passed</span>
                        <span className="block text-zinc-400">
                          {sim.passed} asserts · {(elapsed / 1000).toFixed(1)}s
                        </span>
                      </span>
                    </div>
                  )}

                  <div
                    className={`pointer-events-none absolute inset-0 z-40 bg-white transition-opacity ${
                      sim.flash ? 'opacity-70 duration-75' : 'opacity-0 duration-500'
                    }`}
                  />
                  {sim.scan > 0 && !reduced && !userDesign && (
                    <div key={sim.scan} className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
                      <div className="absolute inset-x-0 h-24 animate-[ba-scan_1.1s_cubic-bezier(.45,.05,.2,1)_both] bg-gradient-to-b from-transparent via-[#3b82f6]/10 to-[#3b82f6]/25">
                        <div className="absolute inset-x-0 bottom-0 h-px bg-[#3b82f6] shadow-[0_0_14px_2px_rgba(59,130,246,0.65)]" />
                      </div>
                      <div className="absolute inset-0 animate-[ba-grid_1.1s_ease-out_both] bg-[linear-gradient(rgba(59,130,246,0.09)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.09)_1px,transparent_1px)] bg-[size:22px_22px]" />
                    </div>
                  )}
                  {userDesign && hover && (
                    <div
                      className="pointer-events-none absolute z-30 rounded-[3px] border-2 border-[#3b82f6] bg-[#3b82f6]/10 transition-[left,top,width,height] duration-150 ease-out"
                      style={{ left: hover.x - 2, top: hover.y - 2, width: hover.w + 4, height: hover.h + 4 }}
                      aria-hidden="true"
                    >
                      <span
                        className={`absolute left-[-2px] rounded-[3px] bg-[#3b82f6] px-1.5 py-0.5 font-mono text-[9.5px] whitespace-nowrap text-white ${
                          hover.y > 22 ? 'bottom-full mb-1' : 'top-full mt-1'
                        }`}
                      >
                        {hover.label} <span className="text-white/70">{Math.round(hover.w)}×{Math.round(hover.h)}</span>
                      </span>
                    </div>
                  )}
                  {userDesign && !hover && !toast && (
                    <div className="pointer-events-none absolute right-3 bottom-3 z-30 rounded-full bg-[#0b0b0c]/85 px-3 py-1 font-mono text-[10px] text-white">
                      hover anything · click to send it to the agent
                    </div>
                  )}
                  {toast && (
                    <div
                      key={toast.id}
                      className="pointer-events-none absolute bottom-3 left-1/2 z-40 flex animate-[ba-toast_0.45s_cubic-bezier(.16,1,.3,1)_both] items-center gap-2 rounded-full bg-[#0b0b0c] px-3.5 py-1.5 font-mono text-[10.5px] whitespace-nowrap text-white shadow-[0_10px_30px_-8px_rgba(0,0,0,0.6)] ring-1 ring-white/15"
                    >
                      <span className="size-1.5 rounded-full bg-[#3b82f6]" />
                      {toast.label} sent to codex
                    </div>
                  )}
                  {!reduced && !userDesign && <Cursor c={sim.cursor} />}
                </div>
              </Frame>
            </div>

            <div className="glass flex min-h-0 flex-col overflow-hidden lg:col-span-4">
              <div className="flex items-center justify-between border-b border-line px-4 py-3 font-mono text-[11px] text-faint">
                <span className="truncate">
                  {scenario.agent} · {scenario.branch}
                </span>
                <span className={`flex shrink-0 items-center gap-1.5 ${sim.result ? 'text-emerald-300' : 'text-accent-hi'}`}>
                  <span className={`size-1.5 rounded-full ${sim.result ? 'bg-emerald-400' : 'animate-pulse-dot bg-accent'}`} />
                  {sim.result ? 'passed' : 'live'}
                </span>
              </div>
              <Pipeline steps={scenario.steps} step={sim.step} />
              <div className="relative min-h-0 flex-1">
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-[#0a0b0d] to-transparent" />
                <div
                  ref={logRef}
                  className="h-[260px] overflow-y-auto px-4 py-3 font-mono text-[11px] leading-[1.7] [scrollbar-width:none] sm:h-[300px] lg:absolute lg:inset-0 lg:h-auto"
                >
                  {sim.log.map((l) => (
                    <div key={l.id} className="line-in flex gap-2.5 break-words">
                      <span className="shrink-0 text-[9.5px] leading-[1.95] text-white/25 tabular-nums">{fmtT(l.t)}</span>
                      <div className="min-w-0 flex-1">
                        {l.kind === 'cmd' && (
                          <>
                            <span className="text-faint">$ </span>
                            <span className="text-fg">{l.text}</span>
                          </>
                        )}
                        {l.kind === 'out' && <span className={l.ok ? 'text-accent-hi' : 'text-dim'}>{l.text}</span>}
                        {l.kind === 'note' && <span className="text-warn">{l.text}</span>}
                        {l.kind === 'json' && <span className="whitespace-pre-wrap text-[#93c5fd]">{l.text}</span>}
                        {l.kind === 'shot' && <ShotThumb name={l.text} />}
                        {l.kind === 'pass' && <PassCard text={l.text} ms={elapsed} passed={sim.passed} />}
                      </div>
                    </div>
                  ))}
                  {!sim.result && !reduced && <span className="ml-[52px] inline-block h-3 w-1.5 animate-blink bg-accent-hi/70 align-middle" />}
                </div>
              </div>
              <div className="grid grid-cols-4 border-t border-line font-mono">
                {[
                  ['steps', `${Math.max(0, Math.min(sim.step + 1, scenario.steps.length))}/${scenario.steps.length}`],
                  ['asserts', `${sim.passed} ✓`],
                  ['time', `${(elapsed / 1000).toFixed(1)}s`],
                  ['shots', String(sim.shots)],
                ].map(([k, v]) => (
                  <div key={k} className="border-r border-line px-3 py-2.5 last:border-0">
                    <div className="text-[9px] tracking-[0.14em] text-faint uppercase">{k}</div>
                    <div className={`mt-0.5 text-[12px] tabular-nums ${k === 'asserts' && sim.passed > 0 ? 'text-emerald-300' : 'text-fg'}`}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <Reveal className="mt-5">
          <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line font-mono text-[12px] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['vshu goto --url <url>', 'open a page in this worktree'],
              ['vshu snapshot', 'page as @e refs an agent can act on'],
              ['vshu click / fill --element @e3', 'interact by ref, not pixels'],
              ['vshu screenshot · diff', 'capture, compare and attach to the chat'],
            ].map(([cmd, what]) => (
              <div key={cmd} className="bg-black p-4">
                <div className="truncate text-fg">{cmd}</div>
                <div className="mt-1 text-faint">{what}</div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
