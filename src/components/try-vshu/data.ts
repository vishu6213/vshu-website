/** Static data + scripted agent behaviour for the interactive "Try Vshu" workspace. Everything is simulated locally. */

export const EASE = [0.16, 1, 0.3, 1] as const

export type AgentId =
  | 'claude'
  | 'codex'
  | 'grok'
  | 'copilot'
  | 'opencode'
  | 'gemini'
  | 'antigravity'
  | 'pi'
  | 'jcode'
  | 'mimo'
  | 'omp'

export type AgentInfo = { name: string; chat: string; color: string; letter: string; models: string[]; install?: boolean }

export const AGENTS: Record<AgentId, AgentInfo> = {
  claude: { name: 'Claude Code', chat: 'Claude', color: '#d97757', letter: 'C', models: ['Fable 5.1', 'Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5'] },
  codex: { name: 'Codex', chat: 'Codex', color: '#e6e7ea', letter: 'X', models: ['GPT-5 Codex', 'GPT-5 Codex Mini'] },
  grok: { name: 'Grok', chat: 'Grok', color: '#cfd3da', letter: 'G', models: ['Grok Code'] },
  copilot: { name: 'GitHub Copilot', chat: 'Copilot', color: '#b9a4f5', letter: 'P', models: ['Auto'] },
  opencode: { name: 'OpenCode', chat: 'OpenCode', color: '#f5c26b', letter: 'O', models: ['Default'] },
  gemini: { name: 'Gemini CLI', chat: 'Gemini', color: '#7dd3fc', letter: 'G', models: ['Gemini Pro', 'Gemini Flash'] },
  antigravity: { name: 'Antigravity', chat: 'Antigravity', color: '#6ea8ff', letter: 'A', models: ['Default'] },
  pi: { name: 'Pi', chat: 'Pi', color: '#e6e7ea', letter: 'π', models: ['Default'] },
  jcode: { name: 'Jcode', chat: 'Jcode', color: '#9ae6b4', letter: 'j', models: ['Default'] },
  mimo: { name: 'MiMo Code', chat: 'MiMo', color: '#fb923c', letter: 'M', models: ['Default'], install: true },
  omp: { name: 'OMP', chat: 'OMP', color: '#c084fc', letter: 'Ω', models: ['Default'], install: true },
}

export const AGENT_ORDER: AgentId[] = ['claude', 'codex', 'grok', 'copilot', 'opencode', 'gemini', 'antigravity', 'pi', 'jcode', 'mimo', 'omp']

export type TreeNode = { name: string; path: string; children?: TreeNode[] }

const f = (path: string): TreeNode => ({ name: path.split('/').pop()!, path })
const d = (path: string, children: TreeNode[]): TreeNode => ({ name: path.split('/').pop()!, path, children })

export const BASE_TREE: TreeNode[] = [
  d('.github', [d('.github/workflows', [f('.github/workflows/ci.yml')])]),
  d('.vshu', [f('.vshu/worktrees.json')]),
  d('src', [
    d('src/cart', [f('src/cart/cart.ts'), f('src/cart/vat.ts')]),
    d('src/components', [f('src/components/Button.tsx'), f('src/components/Header.tsx')]),
    f('src/app.tsx'),
    f('src/main.tsx'),
    f('src/styles.css'),
  ]),
  d('tests', [f('tests/cart.test.ts'), f('tests/vat.test.ts')]),
  f('package.json'),
  f('README.md'),
  f('tsconfig.json'),
  f('vite.config.ts'),
]

export const FILES: Record<string, string> = {
  'src/cart/vat.ts': `export const VAT_RATES = { uk: 20, de: 19, fr: 20 } as const

export type Region = keyof typeof VAT_RATES

/** Adds VAT to a net price in pence. */
export function withVat(net: number, region: Region) {
  const rate = VAT_RATES[region]
  return net + net * rate / 10
}`,
  'src/cart/cart.ts': `import { withVat, type Region } from './vat'

export interface Line { sku: string; qty: number; net: number }

export function total(lines: Line[], region: Region) {
  const net = lines.reduce((s, l) => s + l.qty * l.net, 0)
  return withVat(net, region)
}`,
  'src/app.tsx': `import { Header } from './components/Header'
import { Cart } from './cart/Cart'

export function App() {
  return (
    <main className="app">
      <Header />
      <Cart />
    </main>
  )
}`,
  'src/main.tsx': `import { createRoot } from 'react-dom/client'
import { App } from './app'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)`,
  'src/styles.css': `:root {
  --bg: #ffffff;
  --fg: #0b0b0c;
}

body {
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, sans-serif;
}`,
  'src/components/Header.tsx': `export function Header() {
  return (
    <header className="header">
      <a href="/" className="logo">acme</a>
      <nav>Shop · Cart · Account</nav>
    </header>
  )
}`,
  'src/components/Button.tsx': `export function Button(props: React.ComponentProps<'button'>) {
  return <button className="btn" {...props} />
}`,
  'tests/vat.test.ts': `import { describe, expect, it } from 'vitest'
import { withVat } from '../src/cart/vat'

describe('withVat', () => {
  it('adds 20% UK VAT', () => {
    expect(withVat(1000, 'uk')).toBe(1200)
  })
  it('adds 19% DE VAT', () => {
    expect(withVat(1000, 'de')).toBe(1190)
  })
})`,
  'tests/cart.test.ts': `import { expect, it } from 'vitest'
import { total } from '../src/cart/cart'

it('totals a cart', () => {
  expect(total([{ sku: 'a', qty: 2, net: 500 }], 'uk')).toBe(1200)
})`,
  'package.json': `{
  "name": "acme-web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "test": "vitest run",
    "build": "tsc -b && vite build"
  }
}`,
  'README.md': `# acme-web

Storefront for Acme. React + Vite + Vitest.

- \`pnpm dev\` — start the dev server
- \`pnpm test\` — run the unit tests`,
  'tsconfig.json': `{
  "compilerOptions": { "strict": true, "jsx": "react-jsx", "module": "esnext" }
}`,
  'vite.config.ts': `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({ plugins: [react()] })`,
  '.github/workflows/ci.yml': `name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm i && pnpm test`,
  '.vshu/worktrees.json': `{ "root": "acme-web", "isolate": true }`,
  'src/components/ThemeToggle.tsx': `import { useEffect, useState } from 'react'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return (
    <button className="theme-toggle" onClick={() => setDark((d) => !d)}>
      {dark ? 'Light' : 'Dark'} mode
    </button>
  )
}`,
}

export type DiffLine = { t: '+' | '-' | ' '; s: string }

export type Step =
  | { kind: 'think'; text: string; ms: number }
  | {
      kind: 'tool'
      tool: 'Read' | 'Edit' | 'Write' | 'Bash' | 'Search'
      target: string
      ms: number
      output?: string[]
      diff?: DiffLine[]
      file?: string
      change?: 'M' | 'A'
      content?: string
    }
  | { kind: 'worktrees'; names: { branch: string; agent: AgentId; task: string }[] }
  | { kind: 'text'; text: string }

const VAT_FIX: DiffLine[] = [
  { t: ' ', s: 'export function withVat(net: number, region: Region) {' },
  { t: ' ', s: '  const rate = VAT_RATES[region]' },
  { t: '-', s: '  return net + net * rate / 10' },
  { t: '+', s: '  return net + Math.round((net * rate) / 100)' },
  { t: ' ', s: '}' },
]

const VAT_FIXED = FILES['src/cart/vat.ts'].replace(
  '  return net + net * rate / 10',
  '  return net + Math.round((net * rate) / 100)',
)

export function pickScript(prompt: string, agent: AgentId, fixed: boolean): Step[] {
  const p = prompt.toLowerCase()
  const who = AGENTS[agent].chat

  if (/(test|vat|fail|bug|fix)/.test(p)) {
    if (fixed) {
      return [
        { kind: 'tool', tool: 'Bash', target: 'pnpm vitest run', ms: 1300, output: [' ✓ tests/vat.test.ts (2)', ' ✓ tests/cart.test.ts (1)', '', ' Test Files  2 passed (2)', '      Tests  3 passed (3)'] },
        { kind: 'text', text: 'Everything is already green — all 3 tests pass on this worktree. Nothing to fix right now.' },
      ]
    }
    return [
      { kind: 'think', text: 'Reproducing the failure first, then tracing it to the source.', ms: 900 },
      {
        kind: 'tool',
        tool: 'Bash',
        target: 'pnpm vitest run tests/vat.test.ts',
        ms: 1500,
        output: [' ✗ withVat > adds 20% UK VAT', '   expected 3000 to be 1200', ' ✗ withVat > adds 19% DE VAT', '   expected 2900 to be 1190', '', ' Tests  2 failed (2)'],
      },
      { kind: 'tool', tool: 'Read', target: 'src/cart/vat.ts', ms: 700, file: 'src/cart/vat.ts' },
      { kind: 'think', text: 'The rate is a whole percentage, but it is divided by 10 instead of 100 — VAT comes out 10× too high.', ms: 1100 },
      { kind: 'tool', tool: 'Edit', target: 'src/cart/vat.ts', ms: 900, file: 'src/cart/vat.ts', change: 'M', diff: VAT_FIX, content: VAT_FIXED },
      { kind: 'tool', tool: 'Bash', target: 'pnpm vitest run', ms: 1400, output: [' ✓ tests/vat.test.ts (2)', ' ✓ tests/cart.test.ts (1)', '', ' Test Files  2 passed (2)', '      Tests  3 passed (3)'] },
      {
        kind: 'text',
        text: `Fixed. \`withVat\` divided the percentage by 10, so a 20% rate added 200%. It now divides by 100 and rounds to whole pence. All 3 tests pass — the diff is waiting in **Changes** for your review.`,
      },
    ]
  }

  if (/(dark|theme|mode|toggle|ui|style|color|colour)/.test(p)) {
    return [
      { kind: 'tool', tool: 'Search', target: '"--bg" in src/**', ms: 800, output: ['src/styles.css:2   --bg: #ffffff;'] },
      { kind: 'tool', tool: 'Read', target: 'src/styles.css', ms: 600, file: 'src/styles.css' },
      {
        kind: 'tool',
        tool: 'Edit',
        target: 'src/styles.css',
        ms: 900,
        file: 'src/styles.css',
        change: 'M',
        diff: [
          { t: ' ', s: ':root {' },
          { t: ' ', s: '  --bg: #ffffff;' },
          { t: ' ', s: '  --fg: #0b0b0c;' },
          { t: ' ', s: '}' },
          { t: '+', s: '' },
          { t: '+', s: ":root[data-theme='dark'] {" },
          { t: '+', s: '  --bg: #0b0b0c;' },
          { t: '+', s: '  --fg: #ececee;' },
          { t: '+', s: '}' },
        ],
        content: FILES['src/styles.css'].replace('}\n\nbody', "}\n\n:root[data-theme='dark'] {\n  --bg: #0b0b0c;\n  --fg: #ececee;\n}\n\nbody"),
      },
      {
        kind: 'tool',
        tool: 'Write',
        target: 'src/components/ThemeToggle.tsx',
        ms: 1000,
        file: 'src/components/ThemeToggle.tsx',
        change: 'A',
        diff: FILES['src/components/ThemeToggle.tsx'].split('\n').map((s) => ({ t: '+' as const, s })),
        content: FILES['src/components/ThemeToggle.tsx'],
      },
      {
        kind: 'tool',
        tool: 'Edit',
        target: 'src/components/Header.tsx',
        ms: 800,
        file: 'src/components/Header.tsx',
        change: 'M',
        diff: [
          { t: '+', s: "import { ThemeToggle } from './ThemeToggle'" },
          { t: ' ', s: '' },
          { t: ' ', s: '      <nav>Shop · Cart · Account</nav>' },
          { t: '+', s: '      <ThemeToggle />' },
          { t: ' ', s: '    </header>' },
        ],
        content: "import { ThemeToggle } from './ThemeToggle'\n\n" + FILES['src/components/Header.tsx'].replace('      <nav>Shop · Cart · Account</nav>', '      <nav>Shop · Cart · Account</nav>\n      <ThemeToggle />'),
      },
      {
        kind: 'text',
        text: 'Added dark mode: a `data-theme` palette in `styles.css`, a new `ThemeToggle` that follows the system preference, and the toggle in the header. 3 files changed — open **Changes** to review.',
      },
    ]
  }

  if (/(parallel|worktree|split|agents|team|all)/.test(p)) {
    return [
      { kind: 'think', text: 'Splitting this into independent tasks so each agent gets its own git worktree.', ms: 1000 },
      {
        kind: 'worktrees',
        names: [
          { branch: 'feat/checkout-vat', agent: 'claude', task: 'VAT rounding' },
          { branch: 'fix/header-a11y', agent: 'codex', task: 'header a11y' },
          { branch: 'test/cart-e2e', agent: 'gemini', task: 'cart e2e' },
        ],
      },
      { kind: 'tool', tool: 'Bash', target: 'vshu worktree list', ms: 900, output: ['main                ~/acme-web', 'feat/checkout-vat   ~/.vshu/wt/checkout-vat   claude', 'fix/header-a11y     ~/.vshu/wt/header-a11y    codex', 'test/cart-e2e       ~/.vshu/wt/cart-e2e       gemini'] },
      {
        kind: 'text',
        text: 'Spun up **3 agents in 3 worktrees** — watch them in the sidebar. Each one works on its own branch, so nothing collides, and every diff waits for your review before it merges.',
      },
    ]
  }

  if (/(explain|what|how|readme|repo|project|overview|hello|hi\b|hey)/.test(p)) {
    return [
      { kind: 'tool', tool: 'Read', target: 'README.md', ms: 600, file: 'README.md' },
      { kind: 'tool', tool: 'Read', target: 'package.json', ms: 500, file: 'package.json' },
      { kind: 'tool', tool: 'Read', target: 'src/app.tsx', ms: 500, file: 'src/app.tsx' },
      {
        kind: 'text',
        text: `Hi, I'm ${who} running inside Vshu. **acme-web** is a React + Vite storefront: \`src/app.tsx\` renders the header and cart, pricing lives in \`src/cart/\`, and Vitest covers it in \`tests/\`. Try asking me to *fix the failing VAT test*, *add dark mode*, or *run three agents in parallel*.`,
      },
    ]
  }

  return [
    { kind: 'think', text: 'Finding the right place in the codebase for this.', ms: 900 },
    { kind: 'tool', tool: 'Search', target: `"${prompt.split(/\s+/).slice(0, 3).join(' ')}"`, ms: 800, output: ['src/app.tsx:5', 'src/components/Header.tsx:3'] },
    { kind: 'tool', tool: 'Read', target: 'src/app.tsx', ms: 600, file: 'src/app.tsx' },
    {
      kind: 'tool',
      tool: 'Edit',
      target: 'src/app.tsx',
      ms: 900,
      file: 'src/app.tsx',
      change: 'M',
      diff: [
        { t: ' ', s: '    <main className="app">' },
        { t: ' ', s: '      <Header />' },
        { t: '+', s: `      {/* ${prompt.slice(0, 48)} */}` },
        { t: ' ', s: '      <Cart />' },
      ],
      content: FILES['src/app.tsx'].replace('      <Header />', `      <Header />\n      {/* ${prompt.slice(0, 48)} */}`),
    },
    {
      kind: 'text',
      text: `Done — I made a first pass at “${prompt.slice(0, 80)}” in \`src/app.tsx\`. This is a simulated agent, so the change is illustrative; in the real app ${who} edits your actual repo in its own worktree.`,
    },
  ]
}

export const SUGGESTIONS = [
  'Fix the failing VAT test in @src/cart/vat.ts',
  'Add a dark mode toggle to the header',
  'Run 3 agents in parallel on separate worktrees',
  'Explain this project to me',
]
