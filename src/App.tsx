import { motion, useScroll, useSpring } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { Agents } from './components/Agents'
import { BrowserAgent } from './components/BrowserAgent'
import { Bots } from './components/Bots'
import { CliTerminal } from './components/CliTerminal'
import { Faq, FinalCta, Footer } from './components/Closing'
import { AgentRain } from './components/FallingAgents'
import { Hero } from './components/Hero'
import { HeroIntro } from './components/HeroIntro'
import { LiveFeatures } from './components/LiveFeatures'
import { Nav } from './components/Nav'
import { Remote } from './components/Remote'
import { ScrollScene } from './components/ScrollScene'
import { ScrollStory } from './components/ScrollStory'
import { Workspace } from './components/Workspace'
import { Worktrees } from './components/Worktrees'
import { useSmoothScroll } from './lib/smoothScroll'

export function App() {
  useSmoothScroll()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 34, restDelta: 0.001 })

  // CSS loops (shines, pulses, rails) keep ticking even off screen; pause every top-level block that isn't near the viewport
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const main = mainRef.current
    if (!main) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement
          if (e.isIntersecting) delete el.dataset.offscreen
          else el.dataset.offscreen = ''
        }
      },
      { rootMargin: '200px 0px' },
    )
    for (const child of Array.from(main.children)) io.observe(child)
    return () => io.disconnect()
  }, [])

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
        <div className="absolute -top-[20%] -left-[15%] h-[70vh] w-[70vw] animate-[ambient-drift_26s_ease-in-out_infinite] rounded-full bg-[radial-gradient(closest-side,rgba(140,165,205,0.07),transparent)] will-change-transform" />
        <div className="absolute -right-[20%] -bottom-[25%] h-[80vh] w-[75vw] animate-[ambient-drift_32s_ease-in-out_infinite_reverse] rounded-full bg-[radial-gradient(closest-side,rgba(200,210,230,0.05),transparent)] will-change-transform" />
      </div>
      <Nav />
      <main ref={mainRef} className="relative">
        <HeroIntro />
        <AgentRain after={<ScrollStory />}>
          <Hero />
        </AgentRain>
        <ScrollScene>
          <LiveFeatures />
        </ScrollScene>
        <ScrollScene>
          <Workspace />
        </ScrollScene>
        <ScrollScene>
          <Worktrees />
        </ScrollScene>
        <ScrollScene>
          <BrowserAgent />
        </ScrollScene>
        <ScrollScene>
          <CliTerminal />
        </ScrollScene>
        <ScrollScene>
          <Bots />
        </ScrollScene>
        <ScrollScene>
          <Remote />
        </ScrollScene>
        <ScrollScene>
          <Agents />
        </ScrollScene>
        <ScrollScene>
          <Faq />
        </ScrollScene>
        <ScrollScene>
          <FinalCta />
        </ScrollScene>
      </main>
      <Footer />
    </>
  )
}

export default App
