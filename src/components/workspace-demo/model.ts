export type Status = 'idle' | 'running' | 'needs' | 'done'
export type PaneKind = 'chat' | 'terminal' | 'browser' | 'diff'
export type Tone = 'plain' | 'dim' | 'ok' | 'bad' | 'user' | 'tool' | 'cmd'

export type Feature = 'parallel' | 'worktrees' | 'split' | 'browser' | 'needs' | 'bots' | 'review'

export const FEATURES: { key: Feature; title: string; body: string }[] = [
  { key: 'parallel', title: 'Parallel agents', body: 'Claude Code, Codex and OpenCode work at the same time, each on its own task.' },
  { key: 'worktrees', title: 'A worktree per task', body: 'Every agent gets its own git worktree and branch. Nobody steps on anybody.' },
  { key: 'split', title: 'Split panes', body: 'Chat, terminals and the browser side by side. Watch every agent at once.' },
  { key: 'browser', title: 'Built-in browser', body: 'Agents drive a real Chromium pane: fill, click, check the result.' },
  { key: 'needs', title: 'Needs-you alerts', body: 'When an agent waits on you, the sidebar and a toast say so. Approve in one click.' },
  { key: 'bots', title: 'Bots & automations', body: 'A failing CI run, a schedule or a ticket starts a bot in a fresh worktree.' },
  { key: 'review', title: 'Diff review', body: 'Every change lands as a diff you review and merge. Nothing merges on its own.' },
]

export interface Line {
  id: number
  text: string
  tone: Tone
}

export interface Pane {
  id: string
  agent: string
  branch: string
  kind: PaneKind
  lines: Line[]
}

export interface Worktree {
  branch: string
  agent: string
  status: Status
  bot?: boolean
}

export interface Cursor {
  x: number
  y: number
  on: boolean
  click: number
}

export type CursorName = 'you' | 'claude' | 'codex'

export interface Demo {
  worktrees: Worktree[]
  active: number
  panes: Pane[]
  split: boolean
  browser: { email: string; pass: string; signedIn: boolean }
  toast: 'needs' | 'merged' | null
  botFiring: boolean
  changes: string[]
  merged: boolean
  feature: Feature | null
  seen: Feature[]
  cursors: Record<CursorName, Cursor>
}

/** Design size of the mock window; it is scaled to fit its column. */
export const STAGE_W = 1120
export const STAGE_H = 640

export const NEW_WORKTREES: (Worktree & { kind: PaneKind })[] = [
  { branch: 'feat/checkout-vat', agent: 'Claude Code', status: 'running', kind: 'chat' },
  { branch: 'fix/pty-resize', agent: 'Codex', status: 'running', kind: 'terminal' },
  { branch: 'chore/vite-8', agent: 'OpenCode', status: 'running', kind: 'terminal' },
]

export const SCRIPTS: Record<string, [string, Tone][]> = {
  'feat/checkout-vat': [
    ['Fix the failing VAT test in @src/cart/vat.ts', 'user'],
    ['Read  src/cart/vat.ts', 'tool'],
    ['Edit  src/cart/vat.ts  +6 −2', 'tool'],
    ['Run   pnpm test cart', 'tool'],
    ['✓ 5 passed', 'ok'],
    ['VAT now applies after the discount.', 'plain'],
  ],
  'fix/pty-resize': [
    ['$ rg -n "resize(" src/main/pty', 'cmd'],
    ['resize-coordinator.ts:42', 'dim'],
    ['Edit  resize-coordinator.ts  +14 −5', 'tool'],
    ['$ pnpm db:migrate', 'cmd'],
    ['? apply 1 migration to dev db', 'bad'],
    ['✓ migration applied', 'ok'],
  ],
  'chore/vite-8': [
    ['$ pnpm up vite@8', 'cmd'],
    ['+ vite 8.4.0', 'dim'],
    ['$ pnpm build', 'cmd'],
    ['✗ TS2307 cannot find vite/client', 'bad'],
    ['Edit  tsconfig.app.json  +1 −1', 'tool'],
    ['✓ built in 1.9s', 'ok'],
  ],
}

export const BLANK_CURSOR: Cursor = { x: 560, y: 320, on: false, click: 0 }

export const START: Demo = {
  worktrees: [{ branch: 'main', agent: '', status: 'idle' }],
  active: 0,
  panes: [],
  split: false,
  browser: { email: '', pass: '', signedIn: false },
  toast: null,
  botFiring: false,
  changes: [],
  merged: false,
  feature: null,
  seen: [],
  cursors: { you: BLANK_CURSOR, claude: BLANK_CURSOR, codex: BLANK_CURSOR },
}

let n = 0
const lines = (branch: string) => SCRIPTS[branch].map(([text, tone]) => ({ id: ++n, text, tone }))

/** What reduced-motion visitors see: everything running side by side. */
export const FINAL: Demo = {
  ...START,
  worktrees: [
    { branch: 'main', agent: '', status: 'idle' },
    { ...NEW_WORKTREES[0], status: 'done' },
    { ...NEW_WORKTREES[1], status: 'done' },
    { ...NEW_WORKTREES[2], status: 'done' },
    { branch: 'bot/fix-ci', agent: 'Claude Code', status: 'running', bot: true },
  ],
  active: 1,
  split: true,
  panes: [
    ...NEW_WORKTREES.map((w) => ({ id: w.branch, agent: w.agent, branch: w.branch, kind: w.kind, lines: lines(w.branch) })),
    { id: 'browser', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'browser', lines: [] },
  ],
  browser: { email: 'qa@acme.dev', pass: '••••••••', signedIn: true },
  changes: ['src/cart/vat.ts', 'resize-coordinator.ts', 'tsconfig.app.json'],
  feature: 'parallel',
  seen: FEATURES.map((f) => f.key),
}
