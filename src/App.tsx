import { motion, useScroll, useSpring } from 'framer-motion'
import { Agents } from './components/Agents'
import { BrowserAgent } from './components/BrowserAgent'
import { Bots } from './components/Bots'
import { CliTerminal } from './components/CliTerminal'
import { Faq, FinalCta, Footer } from './components/Closing'
import { Hero } from './components/Hero'
import { HeroIntro } from './components/HeroIntro'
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
      {/* slow-drifting ambient light behind every section so the page never reads as flat black */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-[20%] -left-[15%] h-[70vh] w-[70vw] animate-[ambient-drift_26s_ease-in-out_infinite] rounded-full bg-[radial-gradient(closest-side,rgba(140,165,205,0.07),transparent)] blur-2xl" />
        <div className="absolute -right-[20%] -bottom-[25%] h-[80vh] w-[75vw] animate-[ambient-drift_32s_ease-in-out_infinite_reverse] rounded-full bg-[radial-gradient(closest-side,rgba(200,210,230,0.05),transparent)] blur-2xl" />
      </div>
      <Nav />
      <main className="relative">
        <HeroIntro />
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
