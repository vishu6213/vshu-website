import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LINKS } from '../lib/links'
import { GithubIcon, WindowsIcon } from './ui'

const NAV = [
  { href: '#workspace', label: 'Workspace' },
  { href: '#worktrees', label: 'Worktrees' },
  { href: '#browser', label: 'Browser' },
  { href: '#cli', label: 'CLI' },
  { href: '#bots', label: 'Bots' },
  { href: '#agents', label: 'Agents' },
  { href: '#faq', label: 'FAQ' },
]

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-300 ${
        scrolled || open ? 'border-b border-line bg-black/80 backdrop-blur-md' : 'border-b border-transparent'
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-5 sm:px-8">
        <a href="#top" className="flex items-center gap-2.5" aria-label="Vshu home">
          <img src="/assets/vshu-mark.webp" alt="" className="size-8 rounded-lg" width={32} height={32} />
          <span className="font-display text-[19px] font-semibold tracking-tight text-white">vshu</span>
        </a>

        <ul className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="rounded-full px-3 py-1.5 text-[13.5px] text-dim transition-colors hover:text-white"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-2">
          <a
            href={LINKS.github}
            target="_blank"
            rel="noreferrer"
            className="hidden h-9 items-center gap-2 rounded-full px-3 text-[13.5px] text-dim transition-colors hover:text-white sm:inline-flex"
          >
            <GithubIcon className="size-4" />
            GitHub
          </a>
          <a
            href={LINKS.download}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-medium text-black transition-colors hover:bg-accent-hi sm:gap-2 sm:px-4 sm:text-[13.5px]"
          >
            <WindowsIcon className="size-3.5" />
            Download
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-grid size-9 place-items-center rounded-full border border-line text-fg lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-nav"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-black/95 px-5 pt-2 pb-6 backdrop-blur-md lg:hidden"
        >
          <ul className="grid">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between border-b border-line py-3.5 font-display text-2xl font-medium text-white"
                >
                  {item.label}
                  <span className="font-mono text-xs text-faint">{item.href.slice(1)}</span>
                </a>
              </li>
            ))}
          </ul>
          <a
            href={LINKS.github}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 text-sm text-dim"
          >
            <GithubIcon className="size-4" /> github.com/vishu6213/vshu
          </a>
        </div>
      )}
    </header>
  )
}
