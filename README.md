# Vshu website

Marketing site for [Vshu](https://github.com/vishu6213/vshu), a desktop IDE for running many AI coding agents in parallel.

Vite + React 19 + TypeScript + Tailwind CSS v4 + framer-motion.

```bash
pnpm install
pnpm dev       # http://localhost:5173
pnpm build     # type-check and build to dist/
pnpm preview   # serve dist/
pnpm lint
```

## Layout

- `src/App.tsx`: page order
- `src/components/`: one file per section (Hero, AgentLanes, Workspace, Worktrees, BrowserAgent, CliTerminal, Bots, Remote, Agents, Closing)
- `src/lib/motion.ts`: `useInView`, `useLoop` (pausable demo scripts), `useSpecular` (glass highlight)
- `public/screens/`: real product screenshots
- `public/assets/`: Vshu mark and agent logos

The live demos only run while they are on screen, and show their final state when `prefers-reduced-motion` is set.
