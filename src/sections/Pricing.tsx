import { motion } from 'motion/react'
import { Check } from 'lucide-react'
import { useState } from 'react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { safeHref } from '../lib/links'
import { items, micro, type PricingPackage, type Section } from '../lib/site'

export function Pricing({ section }: { section: Section }) {
  const packages = items<PricingPackage>(section)
  const [yearly, setYearly] = useState(true)
  if (packages.length === 0) return null

  const currency = micro(section, 'currency_symbol')
  const monthlyLabel = micro(section, 'monthly_label')
  const yearlyLabel = micro(section, 'yearly_label')
  const yearlyNote = micro(section, 'yearly_note')
  const popularLabel = micro(section, 'popular_label')
  const freeNote = micro(section, 'price_free_note')
  const unitNote = micro(section, 'price_unit_note')
  const requestLabel = micro(section, 'price_on_request_label', 'Scoped with you')
  const showToggle = packages.some((tier) => !tier.price_on_request)
  const featuresHeading = micro(section, 'features_heading')

  return (
    <section
      id={ANCHORS.pricing}
      className={cx('scroll-mt-24 border-t border-line py-24 sm:py-32', backgroundClass(section.background))}
    >
      <Container>
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />

        {showToggle && (
        <Reveal className="mt-10 flex justify-center">
          <div role="radiogroup" aria-label={yearlyLabel} className="depth relative grid h-12 grid-cols-2 rounded-control bg-surface p-1 text-[14px]">
            {(['monthly', 'yearly'] as const).map((period) => {
              const selected = (period === 'yearly') === yearly
              return (
                <button
                  key={period}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setYearly(period === 'yearly')}
                  className={cx('relative z-10 flex items-center justify-center gap-2 rounded-[10px] px-5 transition-colors', selected ? 'text-fg' : 'text-muted hover:text-fg')}
                >
                  {selected && (
                    <motion.span
                      layoutId="billing-pill"
                      className="absolute inset-0 -z-10 rounded-[10px] bg-white/[0.08]"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                    />
                  )}
                  {period === 'monthly' ? monthlyLabel : yearlyLabel}
                  {period === 'yearly' && yearlyNote && (
                    <span className="rounded-[6px] bg-accent-2/15 px-1.5 py-0.5 text-[11px] text-accent-2">{yearlyNote}</span>
                  )}
                </button>
              )
            })}
          </div>
        </Reveal>
        )}

        <div className={cx('grid gap-4 lg:grid-cols-3', showToggle ? 'mt-10' : 'mt-14')}>
          {packages.map((tier, i) => {
            const price = Number(yearly ? tier.price_yearly : tier.price_monthly)
            const billing = tier.billing_note || (price === 0 ? freeNote : unitNote)
            const href = safeHref(tier.cta_url)
            return (
              <Reveal key={tier.id} delay={i * 0.08} className="h-full">
                <article
                  className={cx(
                    'depth relative flex h-full flex-col rounded-card bg-surface p-7',
                    tier.is_popular
                      ? '[--depth-edge:color-mix(in_oklab,var(--color-accent)_45%,transparent)] [--depth-highlight:rgb(255_181_71/0.25)] shadow-[0_40px_80px_-40px_rgb(255_122_69/0.35)]'
                      : 'shadow-glow',
                  )}
                >
                  {tier.is_popular && popularLabel && (
                    <span className="absolute right-6 top-6 rounded-[8px] bg-accent/15 px-2 py-1 text-[12px] font-medium text-accent">{popularLabel}</span>
                  )}
                  <h3 className="text-[16px] font-semibold">{tier.name}</h3>
                  <p className="mt-1 min-h-[44px] text-[14px] leading-snug text-muted">{tier.description}</p>
                  <div className="mt-6 flex min-h-[44px] items-baseline gap-1">
                    {tier.price_on_request ? (
                      <span className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">
                        {requestLabel}
                      </span>
                    ) : (
                      <>
                        <span className="text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                          {currency}
                          {price}
                        </span>
                        <span className="text-[14px] text-muted">{billing}</span>
                      </>
                    )}
                  </div>
                  <Button variant={tier.is_popular ? 'primary' : 'secondary'} href={href} className="mt-7 w-full">
                    {tier.cta_label}
                  </Button>
                  <ul className="mt-7 flex flex-col gap-3 border-t border-line pt-7" aria-label={featuresHeading || undefined}>
                    {tier.features.map((feature) => (
                      <li key={feature.id} className="flex items-start gap-3 text-[14px] text-fg/90">
                        <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-[6px] bg-white/[0.08]">
                          <Check className="size-3" />
                        </span>
                        {feature.label}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
