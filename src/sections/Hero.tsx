import { motion } from 'motion/react'
import { ArrowRight, Sparkles } from 'lucide-react'

import { Aurora } from '../components/Aurora'
import { ANCHORS, backgroundClass } from '../components/Block'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { DashboardMock } from '../components/DashboardMock'
import { cx } from '../lib/cx'
import { safeHref } from '../lib/links'
import { items, micro, type HeroBadge, type Section, type SiteInfo } from '../lib/site'

const ease = [0.22, 1, 0.36, 1] as const

function splitHighlight(text: string, highlight: string): [string, string, string] {
  if (!highlight) return [text, '', '']
  const index = text.toLowerCase().indexOf(highlight.toLowerCase())
  if (index === -1) return [text, '', '']
  return [text.slice(0, index), text.slice(index, index + highlight.length), text.slice(index + highlight.length)]
}

export function Hero({ section, site }: { section: Section; site: SiteInfo }) {
  const badge = items<HeroBadge>(section)[0]
  const lineOne = section.heading
  const lineTwo = micro(section, 'heading_line_two')
  const highlight = micro(section, 'highlight') || section.heading_highlight
  const secondaryLabel = micro(section, 'secondary_label')
  const secondaryHref = safeHref(micro(section, 'secondary_url'))
  const footnote = micro(section, 'footnote')
  const [before, word, after] = splitHighlight(lineTwo, highlight)

  return (
    <section id={ANCHORS.hero} className={cx('relative overflow-hidden pt-36 pb-10 sm:pt-44', backgroundClass(section.background))}>
      <Aurora />
      <div aria-hidden className="grid-lines absolute inset-x-0 top-0 h-[720px]" />
      <div aria-hidden className="noise pointer-events-none absolute inset-0" />

      <Container className="relative">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          {badge && (
            <motion.a
              href={safeHref(badge.url)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease }}
              className="depth relative inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-white/[0.04] pl-3 pr-4 text-[13px] text-muted backdrop-blur transition-colors hover:text-fg"
            >
              <Sparkles className="size-3.5 text-accent" />
              {badge.label}
              <ArrowRight className="size-3.5" />
            </motion.a>
          )}

          {lineOne && (
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease }}
              className="mt-6 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[64px] sm:leading-[1.02] md:text-[76px]"
            >
              {lineOne}
              {lineTwo && (
                <>
                  <br />{' '}
                  {before}
                  {word && <span className="text-gradient">{word}</span>}
                  {after}
                </>
              )}
            </motion.h1>
          )}

          {section.subheading && (
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2, ease }}
              className="mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-muted sm:text-[19px]"
            >
              {section.subheading}
            </motion.p>
          )}

          {(section.cta || secondaryLabel) && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3, ease }}
              className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
            >
              {section.cta && (
                <Button size="lg" href={safeHref(section.cta.url)} className="w-full sm:w-auto">
                  {section.cta.label}
                  <ArrowRight />
                </Button>
              )}
              {secondaryLabel && (
                <Button size="lg" variant="secondary" href={secondaryHref} className="w-full sm:w-auto">
                  {secondaryLabel}
                </Button>
              )}
            </motion.div>
          )}
          {footnote && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.5 }}
              className="mt-4 text-[13px] text-faint"
            >
              {footnote}
            </motion.p>
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, rotateX: 12 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.1, delay: 0.35, ease }}
          style={{ transformPerspective: 1400 }}
          className="relative mx-auto mt-16 max-w-[1040px] sm:mt-20"
        >
          <div
            aria-hidden
            className="absolute inset-x-0 -top-10 bottom-0 -z-10 rounded-[40px] bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklab,var(--color-accent)_22%,transparent),transparent)] blur-2xl sm:-inset-x-10"
          />
          {section.image.url ? (
            <img
              src={section.image.url}
              alt={section.image.alt}
              width={1040}
              height={585}
              className="depth relative aspect-[16/10] w-full rounded-window object-cover shadow-glow sm:aspect-[16/9]"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          ) : (
            <DashboardMock companyName={site.company_name} />
          )}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-40 bg-gradient-to-t from-bg to-transparent" />
        </motion.div>
      </Container>
    </section>
  )
}
