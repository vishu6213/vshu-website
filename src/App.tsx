import { motion, useScroll, useSpring } from 'framer-motion'
import { Agents } from './components/Agents'
import { BrowserAgent } from './components/BrowserAgent'
import { Bots } from './components/Bots'
import { CliTerminal } from './components/CliTerminal'
import { Faq, FinalCta, Footer } from './components/Closing'
import { Hero } from './components/Hero'
import { LiveFeatures } from './components/LiveFeatures'
import { Nav } from './components/Nav'
import { Remote } from './components/Remote'
import { VideoShowcases } from './components/VideoShowcases'
import { Workspace } from './components/Workspace'
import { Worktrees } from './components/Worktrees'

export function App() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 34, restDelta: 0.001 })

  return (
    <>
      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <motion.div
        aria-hidden="true"
        style={{ scaleX, transformOrigin: '0% 50%' }}
        className="fixed inset-x-0 top-0 z-[60] h-px bg-[linear-gradient(90deg,#8a95a6,#dbe5f4,#ffffff)]"
      />
      <Nav />
      <main>
        <Hero />
        <LiveFeatures />
        <VideoShowcases />
        <Workspace />
        <Worktrees />
        <BrowserAgent />
        <CliTerminal />
        <Bots />
        <Remote />
        <Agents />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <div className="grain" aria-hidden="true" />
    </>
  )
}

export default App
