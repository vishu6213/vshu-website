import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { useInView, useLoop, useReduced, useSpecular } from '../lib/motion'
import { Reveal, SectionHead } from './ui'

type Page = 'blank' | 'login' | 'app'
interface LogLine {
  id: number
  kind: 'cmd' | 'out' | 'note'
  text: string
  ok?: boolean
}

interface Sim {
  url: string
  page: Page
  loading: boolean
  refs: boolean
  email: string
  pass: string
  pressed: boolean
  flash: boolean
  design: boolean
  cursor: { x: number; y: number; on: boolean; who: string; click: number }
  log: LogLine[]
}

const START: Sim = {
  url: '',
  page: 'blank',
  loading: false,
  refs: false,
  email: '',
  pass: '',
  pressed: false,
  flash: false,
  design: false,
  cursor: { x: 260, y: 180, on: false, who: 'codex', click: 0 },
  log: [],
}

const FINAL: Sim = {
  ...START,
  url: 'localhost:5173/login',
  page: 'login',
  refs: true,
  email: 'dev@acme.test',
  pass: '••••••••',
  log: [
    { id: 1, kind: 'cmd', text: 'vshu goto --url http://localhost:5173/login' },
    { id: 2, kind: 'out', text: '✓ 200 · /login', ok: true },
    { id: 3, kind: 'cmd', text: 'vshu snapshot --json' },
    { id: 4, kind: 'out', text: '@e1 textbox "Email"' },
    { id: 5, kind: 'out', text: '@e2 textbox "Password"' },
    { id: 6, kind: 'out', text: '@e3 button "Sign in"' },
    { id: 7, kind: 'cmd', text: 'vshu fill --element @e1 --value "dev@acme.test"' },
    { id: 8, kind: 'cmd', text: 'vshu click --element @e3' },
  ],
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

function Field({ label, value, refId, showRef, innerRef, focus }: {
  label: string
  value: string
  refId: string
  showRef: boolean
  innerRef: RefObject<HTMLDivElement | null>
  focus: boolean
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] text-zinc-500">{label}</div>
      <div
        ref={innerRef}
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

function Frame({ children, url, loading }: { children: ReactNode; url: string; loading: boolean }) {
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
        <span className="hidden rounded-full border border-line px-2.5 py-1 font-mono text-[10px] text-dim sm:inline">
          Design Mode
        </span>
      </div>
      {children}
    </>
  )
}

export function BrowserAgent() {
  const sectionRef = useRef<HTMLDivElement>(null)
  const glass = useSpecular<HTMLDivElement>()
  const pageRef = useRef<HTMLDivElement>(null)
  const emailRef = useRef<HTMLDivElement>(null)
  const passRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLDivElement>(null)
  const upgradeRef = useRef<HTMLDivElement>(null)
  const inView = useInView(sectionRef)
  const reduced = useReduced()
  const [sim, setSim] = useState<Sim>(reduced ? FINAL : START)
  const idRef = useRef(100)

  useLoop(inView, !reduced, async ({ sleep }) => {
    const set = (patch: Partial<Sim>) => setSim((s) => ({ ...s, ...patch }))
    const log = (kind: LogLine['kind'], text: string, ok?: boolean) =>
      setSim((s) => ({ ...s, log: [...s.log, { id: ++idRef.current, kind, text, ok }].slice(-11) }))
    const moveTo = async (el: HTMLElement | null, who: string) => {
      const page = pageRef.current
      if (!el || !page) return
      const p = page.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      setSim((s) => ({
        ...s,
        cursor: { ...s.cursor, on: true, who, x: r.left - p.left + r.width * 0.62, y: r.top - p.top + r.height * 0.55 },
      }))
      await sleep(820)
    }
    const click = () => setSim((s) => ({ ...s, cursor: { ...s.cursor, click: s.cursor.click + 1 } }))
    const type = async (key: 'email' | 'pass', text: string) => {
      for (let i = 1; i <= text.length; i++) {
        set({ [key]: text.slice(0, i) })
        await sleep(55)
      }
    }

    setSim((s) => ({ ...START, cursor: { ...s.cursor, on: false } }))
    await sleep(700)

    log('cmd', 'vshu goto --url http://localhost:5173/login')
    const url = 'localhost:5173/login'
    for (let i = 1; i <= url.length; i += 2) {
      set({ url: url.slice(0, i + 1) })
      await sleep(40)
    }
    set({ loading: true })
    await sleep(650)
    set({ loading: false, page: 'login' })
    log('out', '✓ 200 · /login', true)
    await sleep(900)

    log('cmd', 'vshu snapshot --json')
    await sleep(500)
    set({ refs: true })
    log('out', '@e1 textbox "Email"')
    await sleep(180)
    log('out', '@e2 textbox "Password"')
    await sleep(180)
    log('out', '@e3 button "Sign in"')
    await sleep(1100)

    log('cmd', 'vshu fill --element @e1 --value "dev@acme.test"')
    await moveTo(emailRef.current, 'codex')
    click()
    await type('email', 'dev@acme.test')
    await sleep(400)

    log('cmd', 'vshu fill --element @e2 --value "********"')
    await moveTo(passRef.current, 'codex')
    click()
    await type('pass', '••••••••')
    await sleep(400)

    log('cmd', 'vshu click --element @e3')
    await moveTo(btnRef.current, 'codex')
    click()
    set({ pressed: true })
    await sleep(220)
    set({ pressed: false, loading: true, refs: false })
    await sleep(600)
    set({ loading: false, page: 'app', url: 'localhost:5173/app' })
    log('out', '✓ navigated → /app', true)
    await sleep(900)

    log('cmd', 'vshu screenshot --json')
    await sleep(300)
    set({ flash: true })
    await sleep(160)
    set({ flash: false })
    log('out', '✓ screenshot attached to chat', true)
    await sleep(1200)

    log('note', '# you, Design Mode: click “Upgrade”')
    await moveTo(upgradeRef.current, 'you')
    click()
    set({ design: true })
    await sleep(700)
    log('out', '→ DOM, computed CSS and crop sent to codex', true)
    await sleep(3200)
    setSim((s) => ({ ...s, cursor: { ...s.cursor, on: false } }))
    await sleep(500)
  })

  const focus = (k: 'email' | 'pass') =>
    sim.page === 'login' && !reduced && sim.cursor.on && (k === 'email' ? sim.email.length > 0 && sim.pass === '' : sim.pass.length > 0)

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
          lede="Every worktree gets its own Chromium pane. Agents drive it from the vshu CLI: go to a URL, read the page as element refs, fill, click, screenshot. You can point at things too. Design Mode drops an element's DOM, styles and a crop straight into the chat."
        />

        <div ref={sectionRef} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div ref={glass} className="glass overflow-hidden lg:col-span-8">
            <Frame url={sim.url} loading={sim.loading}>
              <div ref={pageRef} className="relative h-[340px] overflow-hidden bg-[#f4f4f2] sm:h-[420px]">
                {sim.page === 'blank' && <div className="absolute inset-0 bg-[#f4f4f2]" />}

                {sim.page === 'login' && (
                  <div className="absolute inset-0 flex flex-col">
                    <div className="flex h-11 items-center gap-2 border-b border-zinc-200 bg-white px-4">
                      <span className="size-4 rounded bg-zinc-900" />
                      <span className="text-[12px] font-semibold text-zinc-900">acme</span>
                      <span className="ml-auto h-2 w-10 rounded bg-zinc-200" />
                      <span className="h-2 w-10 rounded bg-zinc-200" />
                    </div>
                    <div className="grid flex-1 place-items-center px-4">
                      <div className="w-full max-w-[290px] rounded-xl border border-zinc-200 bg-white p-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)]">
                        <div className="text-[15px] font-semibold text-zinc-900">Sign in to acme</div>
                        <div className="mt-1 mb-4 h-2 w-32 rounded bg-zinc-100" />
                        <div className="grid gap-3">
                          <Field label="Email" value={sim.email} refId="@e1" showRef={sim.refs} innerRef={emailRef} focus={focus('email')} />
                          <Field label="Password" value={sim.pass} refId="@e2" showRef={sim.refs} innerRef={passRef} focus={focus('pass')} />
                          <div className="relative mt-1">
                            <RefTag id="@e3" show={sim.refs} />
                            <div
                              ref={btnRef}
                              className={`grid h-8 place-items-center rounded-md bg-zinc-900 text-[12px] font-medium text-white transition-transform duration-150 ${
                                sim.pressed ? 'scale-[0.97] bg-zinc-700' : ''
                              }`}
                            >
                              Sign in
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {sim.page === 'app' && (
                  <div className="line-in absolute inset-0 flex">
                    <div className="hidden w-36 shrink-0 flex-col gap-2.5 border-r border-zinc-200 bg-white p-4 sm:flex">
                      <span className="mb-2 flex items-center gap-2">
                        <span className="size-4 rounded bg-zinc-900" />
                        <span className="text-[12px] font-semibold text-zinc-900">acme</span>
                      </span>
                      {[70, 55, 62, 48].map((w) => (
                        <span key={w} className="h-2 rounded bg-zinc-200" style={{ width: `${w}%` }} />
                      ))}
                    </div>
                    <div className="flex-1 p-3.5 sm:p-5">
                      <div className="text-[16px] font-semibold text-zinc-900">Good morning, dev</div>
                      <div className="mt-1.5 h-2 w-40 rounded bg-zinc-200" />
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        {[0, 1].map((k) => (
                          <div key={k} className="rounded-lg border border-zinc-200 bg-white p-3">
                            <div className="h-2 w-12 rounded bg-zinc-200" />
                            <div className="mt-2 h-4 w-16 rounded bg-zinc-800" />
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between rounded-lg border border-zinc-200 bg-white p-3">
                        <div>
                          <div className="text-[12px] font-medium text-zinc-900">Free plan</div>
                          <div className="mt-1 h-2 w-24 rounded bg-zinc-200" />
                        </div>
                        <div className="relative">
                          <div
                            ref={upgradeRef}
                            className={`rounded-md bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-white ${
                              sim.design ? 'outline-2 outline-offset-2 outline-[#3b82f6]' : ''
                            }`}
                          >
                            Upgrade
                          </div>
                          {sim.design && (
                            <div className="line-in absolute right-0 bottom-full mb-3 w-max max-w-[210px] rounded-md bg-[#0b0b0c] px-2.5 py-1.5 font-mono text-[10px] leading-4 text-white shadow-lg sm:max-w-none">
                              <div className="text-accent-hi">button.upgrade</div>
                              <div className="text-zinc-400">13px / 500 · pad 8 14 · #18181b</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div
                  className={`pointer-events-none absolute inset-0 z-40 bg-white transition-opacity ${
                    sim.flash ? 'opacity-70 duration-75' : 'opacity-0 duration-500'
                  }`}
                />
                {!reduced && <Cursor c={sim.cursor} />}
              </div>
            </Frame>
          </div>

          <div className="glass flex flex-col overflow-hidden lg:col-span-4">
            <div className="flex items-center justify-between border-b border-line px-4 py-3 font-mono text-[11px] text-faint">
              <span>codex · test/login-e2e</span>
              <span className="flex items-center gap-1.5 text-accent-hi">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />
                live
              </span>
            </div>
            <div className="flex h-[210px] flex-col justify-end overflow-hidden p-4 font-mono text-[11.5px] leading-[1.7] sm:h-[260px] lg:h-auto lg:flex-1">
              {sim.log.map((l) => (
                <div key={l.id} className="line-in break-words">
                  {l.kind === 'cmd' && (
                    <>
                      <span className="text-faint">$ </span>
                      <span className="text-fg">{l.text}</span>
                    </>
                  )}
                  {l.kind === 'out' && <span className={l.ok ? 'text-accent-hi' : 'text-dim'}>{l.text}</span>}
                  {l.kind === 'note' && <span className="text-warn">{l.text}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <Reveal className="mt-5">
          <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line font-mono text-[12px] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['vshu goto --url <url>', 'open a page in this worktree'],
              ['vshu snapshot', 'page as @e refs an agent can act on'],
              ['vshu click / fill --element @e3', 'interact by ref, not pixels'],
              ['vshu screenshot', 'capture and attach to the chat'],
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
