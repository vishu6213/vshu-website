export type Status = 'idle' | 'running' | 'needs' | 'done'
export type PaneKind = 'chat' | 'terminal' | 'browser' | 'diff'
export type Tone = 'plain' | 'dim' | 'ok' | 'bad' | 'user' | 'tool' | 'cmd'

export type Feature = 'worktrees' | 'parallel' | 'split' | 'browser' | 'needs' | 'bots' | 'review'

export const FEATURES: {
  key: Feature
  step: string
  title: string
  body: string
  actor: CursorName
  action: string
}[] = [
  {
    key: 'worktrees',
    step: '01',
    title: 'A worktree per task',
    body: 'Click + to spin up an isolated Git worktree and dispatch a task straight from the chat composer.',
    actor: 'you',
    action: '+ New worktree -> feat/checkout-vat',
  },
  {
    key: 'parallel',
    step: '02',
    title: 'Parallel multi-agent split',
    body: 'Split work across Claude Code, Codex, and OpenCode simultaneously without branch collisions.',
    actor: 'you',
    action: 'Splitting task across 3 isolated agents',
  },
  {
    key: 'split',
    step: '03',
    title: 'Split panes & terminals',
    body: 'Split chat, multiple PTY terminals, and the embedded browser side by side in one workspace.',
    actor: 'you',
    action: '⊞ Split workspace & split terminal pane',
  },
  {
    key: 'browser',
    step: '04',
    title: 'Built-in Chromium browser',
    body: 'Agents fill forms, click buttons, and verify live localhost previews inside the ADE.',
    actor: 'claude',
    action: 'Claude driving localhost:5173/login',
  },
  {
    key: 'needs',
    step: '05',
    title: 'Needs-you alerts',
    body: 'When an agent hits a gate, the sidebar and toast alert you. One click approves and resumes.',
    actor: 'you',
    action: 'Approve Codex migration prompt',
  },
  {
    key: 'bots',
    step: '06',
    title: 'Bots & automations',
    body: 'Trigger CI Fixer or scheduled bots to spawn fresh worktrees and patch failures automatically.',
    actor: 'you',
    action: 'CI Fixer Bot -> bot/fix-ci',
  },
  {
    key: 'review',
    step: '07',
    title: 'Diff review & merge',
    body: 'Inspect unified diffs, pin inline review notes to specific lines, and merge cleanly into main.',
    actor: 'you',
    action: 'Pin inline note & Merge into main',
  },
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
  action?: string
}

export type CursorName = 'you' | 'claude' | 'codex'

export interface Demo {
  worktrees: Worktree[]
  active: number
  panes: Pane[]
  split: boolean
  splitTerminal: boolean
  composerText: string
  diffNote: string | null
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
    ['Fix the failing VAT test in @src/cart/vat.ts & split workers', 'user'],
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
    ['✓ migration applied (14/14 green)', 'ok'],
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

export const BLANK_CURSOR: Cursor = { x: 560, y: 320, on: false, click: 0, action: '' }

export const START: Demo = {
  worktrees: [{ branch: 'main', agent: '', status: 'idle' }],
  active: 0,
  panes: [],
  split: false,
  splitTerminal: false,
  composerText: '',
  diffNote: null,
  browser: { email: '', pass: '', signedIn: false },
  toast: null,
  botFiring: false,
  changes: [],
  merged: false,
  feature: 'worktrees',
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
  splitTerminal: true,
  panes: [
    ...NEW_WORKTREES.map((w) => ({ id: w.branch, agent: w.agent, branch: w.branch, kind: w.kind, lines: lines(w.branch) })),
    { id: 'browser', agent: 'Claude Code', branch: 'feat/checkout-vat', kind: 'browser', lines: [] },
  ],
  browser: { email: 'qa@acme.dev', pass: '••••••••', signedIn: true },
  changes: ['src/cart/vat.ts', 'resize-coordinator.ts', 'tsconfig.app.json'],
  feature: 'parallel',
  seen: FEATURES.map((f) => f.key),
}
