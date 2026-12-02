import { AnimatePresence, motion } from 'motion/react'
import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { Logo } from '../components/Logo'
import { cx } from '../lib/cx'
import { safeHref } from '../lib/links'
import { items, type NavItem, type Section, type SiteInfo } from '../lib/site'

// UI-only strings (allowed to stay in code): the accessible names on the nav,
// menu button and drawer. Every visible label comes from the payload.
export function Nav({
  section,
  site,
  shifted,
}: {
  section: Section
  site: SiteInfo
  shifted: boolean
}) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const links = items<NavItem>(section)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    const first = drawerRef.current?.querySelector<HTMLElement>('a, button')
    first?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !drawerRef.current) return
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      )
      if (focusable.length === 0) return
      const firstItem = focusable[0]
      const lastItem = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus?.()
    }
  }, [open])

  const signInHref = safeHref(site.header.secondary?.url)
  const ctaHref = safeHref(site.header.cta?.url)

  return (
    <header
      className={cx(
        'fixed inset-x-0 z-50 flex justify-center px-4 pt-4 transition-[top] duration-300',
        shifted ? 'top-10' : 'top-0',
      )}
    >
      <nav
        aria-label="Main"
        className={cx(
          'relative flex h-14 w-full max-w-[1120px] items-center justify-between rounded-control-lg px-2 pl-3 transition-[background-color,box-shadow] duration-300',
          scrolled || open ? 'depth bg-bg/70 shadow-[0_10px_40px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl' : 'bg-transparent',
        )}
      >
        <Logo name={site.company_name} image={site.logo} className="min-h-11" />
        <ul className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const href = safeHref(link.url)
            return (
              <li key={link.id}>
                <a
                  href={href}
                  className="inline-flex h-11 items-center rounded-[12px] px-3 text-[14px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
                >
                  {link.label}
                </a>
              </li>
            )
          })}
        </ul>
        <div className="hidden items-center gap-2 md:flex">
          {site.header.secondary && (
            <Button variant="ghost" href={signInHref} className="h-11 px-3 text-[14px]">
              {site.header.secondary.label}
            </Button>
          )}
          {site.header.cta && (
            <Button href={ctaHref} className="h-11 rounded-[12px] px-4 text-[14px]">
              {site.header.cta.label}
            </Button>
          )}
        </div>
        <button
          ref={toggleRef}
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((value) => !value)}
          className="grid size-11 place-items-center rounded-[12px] text-fg transition-colors hover:bg-white/[0.06] md:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={drawerRef}
            key="sheet"
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="depth absolute inset-x-4 top-[calc(100%+8px)] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-card bg-surface p-3 shadow-glow md:hidden"
          >
            <ul className="flex flex-col">
              {links.map((link) => (
                <li key={link.id}>
                  <a
                    href={safeHref(link.url)}
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center rounded-control px-3 text-[16px] text-fg transition-colors hover:bg-white/[0.06]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            {(site.header.secondary || site.header.cta) && (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-3">
                {site.header.secondary && (
                  <Button variant="secondary" href={signInHref} onClick={() => setOpen(false)} className="h-12">
                    {site.header.secondary.label}
                  </Button>
                )}
                {site.header.cta && (
                  <Button href={ctaHref} onClick={() => setOpen(false)} className="h-12">
                    {site.header.cta.label}
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
