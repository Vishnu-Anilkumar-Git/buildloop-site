import { MotionConfig } from 'motion/react'
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'

import { Announcement } from './components/Announcement'
import { BlockBoundary } from './components/Block'
import { Container } from './components/Container'
import { LogoMark } from './components/Logo'
import { FloatingActions } from './components/FloatingActions'
import { applyTheme } from './lib/theme'
import { loadSite, type Section, type SiteData, type SiteInfo } from './lib/site'
import { Cta } from './sections/Cta'
import { Faq } from './sections/Faq'
import { Features } from './sections/Features'
import { Footer } from './sections/Footer'
import { Hero } from './sections/Hero'
import { LogoCloud } from './sections/LogoCloud'
import { Metrics } from './sections/Metrics'
import { Nav } from './sections/Nav'
import { Pricing } from './sections/Pricing'
import { Security } from './sections/Security'
import { Showcase } from './sections/Showcase'
import { Steps } from './sections/Steps'
import { Testimonials } from './sections/Testimonials'
import { Work } from './sections/Work'

/*
 * UI-only strings (allowed in code, listed as required by the brief): the
 * loading announcement, the error panel and its retry button, the empty-state
 * note, and the preview badge. No marketing copy lives here.
 */

type BlockProps = { section: Section; site: SiteInfo }

const BLOCKS: Record<string, (props: BlockProps) => ReactElement | null> = {
  hero: ({ section, site }) => <Hero section={section} site={site} />,
  clients: ({ section }) => <LogoCloud section={section} />,
  services: ({ section }) => <Features section={section} />,
  work: ({ section }) => <Work section={section} />,
  process: ({ section }) => <Steps section={section} />,
  security: ({ section }) => <Security section={section} />,
  showcase: ({ section }) => <Showcase section={section} />,
  metrics: ({ section }) => <Metrics section={section} />,
  testimonials: ({ section }) => <Testimonials section={section} />,
  pricing: ({ section }) => <Pricing section={section} />,
  faq: ({ section }) => <Faq section={section} />,
  cta: ({ section, site }) => <Cta section={section} site={site} />,
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SiteData }

export function App() {
  const preview = useMemo(() => new URLSearchParams(window.location.search).get('preview'), [])
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(() => {
    setState({ status: 'loading' })
    loadSite(preview)
      .then((data) => setState({ status: 'ready', data }))
      .catch((error: unknown) => {
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'The site content could not be loaded.',
        })
      })
  }, [preview])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (state.status === 'ready') applyTheme(state.data.site)
  }, [state])

  if (state.status === 'loading') {
    return (
      <div aria-busy="true" className="min-h-screen">
        <p className="sr-only">Loading content</p>
        <div className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4" aria-hidden>
          <div className="h-14 w-full max-w-[1120px] animate-pulse rounded-control-lg bg-white/[0.04]" />
        </div>
        <main className="pt-36">
          <Container>
            <div className="mx-auto max-w-2xl animate-pulse text-center" aria-hidden>
              <div className="mx-auto h-7 w-44 rounded-[8px] bg-white/[0.06]" />
              <div className="mx-auto mt-6 h-14 w-full rounded-[10px] bg-white/[0.07] sm:h-16" />
              <div className="mx-auto mt-3 h-14 w-4/5 rounded-[10px] bg-white/[0.06]" />
              <div className="mx-auto mt-6 h-4 w-2/3 rounded-[4px] bg-white/[0.05]" />
              <div className="mx-auto mt-8 h-12 w-40 rounded-control-lg bg-white/[0.08]" />
            </div>
            <div
              aria-hidden
              className="mx-auto mt-16 aspect-[4/3] w-full max-w-[1040px] animate-pulse rounded-window bg-white/[0.04] sm:aspect-[16/9]"
            />
            <div className="mt-20 grid animate-pulse gap-4 md:grid-cols-3" aria-hidden>
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-64 rounded-card bg-white/[0.03]" />
              ))}
            </div>
          </Container>
        </main>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <main id="main" role="alert" className="grid min-h-screen place-items-center px-6">
        <div className="depth relative w-full max-w-md rounded-card bg-surface p-8 text-center shadow-glow">
          <div className="mx-auto flex size-12 items-center justify-center rounded-[16px] bg-white/[0.04]">
            <LogoMark className="size-9 rounded-[13px]" />
          </div>
          <h1 className="mt-5 text-[22px] font-semibold tracking-tight">We couldn't load the site</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">{state.message}</p>
          <button
            type="button"
            onClick={load}
            className="mt-6 inline-flex h-12 items-center rounded-control bg-fg px-5 text-[14px] font-medium text-bg"
          >
            Try again
          </button>
          <p className="mt-4 text-[13px] text-faint">
            If this keeps happening, the content service may be offline. Nothing is lost; this page
            only reads content.
          </p>
        </div>
      </main>
    )
  }

  const { site, sections } = state.data
  const header = sections.find((section) => section.key === 'header' && !section.empty)
  const footer = sections.find((section) => section.key === 'footer' && !section.empty)
  const page = sections.filter((section) => !section.chrome && !section.empty)
  const shifted = Boolean(site.announcement.enabled)

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:inline-flex focus:h-11 focus:items-center focus:rounded-control focus:bg-fg focus:px-4 focus:text-[14px] focus:font-medium focus:text-bg"
      >
        Skip to content
      </a>
      <Announcement site={site} />
      {header && <Nav section={header} site={site} shifted={shifted} />}
      <main id="main" tabIndex={-1}>
        {page.map((section) => {
          const Block = BLOCKS[section.key]
          if (!Block) return null
          return (
            <BlockBoundary key={section.key} label={section.label}>
              <Block section={section} site={site} />
            </BlockBoundary>
          )
        })}
        {page.length === 0 && (
          <section className="grid min-h-[70vh] place-items-center py-24">
            <Container>
              <div className="depth relative mx-auto max-w-md rounded-card bg-surface p-8 text-center shadow-glow">
                <LogoMark className="mx-auto size-11 rounded-[15px]" />
                <h1 className="mt-5 text-[22px] font-semibold tracking-tight">Nothing published yet</h1>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  Every block is switched off. Turn one on in the admin and it will appear here on
                  the next load.
                </p>
              </div>
            </Container>
          </section>
        )}
      </main>
      {footer && <Footer section={footer} site={site} />}
      <FloatingActions site={site} />
      {state.data.preview && (
        <div className="fixed bottom-5 left-5 z-50 rounded-[10px] border border-line bg-surface/90 px-3 py-1.5 text-[12px] text-accent-2 backdrop-blur">
          Preview: hidden sections are included
        </div>
      )}
    </MotionConfig>
  )
}
