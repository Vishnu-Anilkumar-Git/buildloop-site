import { motion } from 'motion/react'
import { MousePointer2 } from 'lucide-react'
import type { ReactElement } from 'react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Monogram } from '../components/DashboardMock'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { canAnimateOnMount } from '../lib/motion'
import { items, type Section, type Service } from '../lib/site'

/*
 * UI-only decorative strings inside the illustrations. These are part of the
 * product mock the design uses, not marketing copy, and are listed here as
 * required: cursor names "Maya"/"Daniel", monogram initials MC, DO, SM, the
 * composer placeholder text, and the column headings in the board panel.
 * Everything a visitor could mistake for real content (the note, rule
 * labels, the cycle-time stat, the app tiles) is seeded as Highlight rows.
 */

const visuals: Record<Service['visual'], (service: Service) => ReactElement> = {
  collab: CollabVisual,
  automation: AutomationVisual,
  analytics: AnalyticsVisual,
  integrations: IntegrationsVisual,
}

export function Features({ section }: { section: Section }) {
  const services = items<Service>(section)

  return (
    <section id={ANCHORS.services} className={cx('scroll-mt-24 py-24 sm:py-32', backgroundClass(section.background))}>
      <Container>
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />
        <div className="mt-14 grid auto-rows-[320px] grid-cols-1 gap-4 md:grid-cols-3">
          {services.map((service, i) => {
            const Visual = visuals[service.visual] ?? CollabVisual
            return (
              <Reveal key={service.id} delay={(i % 3) * 0.08} className={cx(service.span === 2 && 'md:col-span-2')}>
                <article className="depth group relative flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-glow transition-colors duration-300 hover:[--depth-edge:rgb(255_236_224/0.22)]">
                  <div className="relative flex-1 overflow-hidden">
                    {service.image.url ? (
                      <img
                        src={service.image.url}
                        alt={service.image.alt}
                        width={600}
                        height={400}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <Visual {...service} />
                    )}
                  </div>
                  {/* Fixed height so dividers line up across a row regardless of copy length. */}
                  <div className="relative h-[96px] border-t border-line px-6 pt-4">
                    <h3 className="text-[16px] font-semibold tracking-tight">{service.title}</h3>
                    <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-muted">{service.description}</p>
                  </div>
                </article>
              </Reveal>
            )
          })}
        </div>
      </Container>
    </section>
  )
}

function Cursor({ name, hue, className }: { name: string; hue: number; className?: string }) {
  return (
    <div className={cx('absolute flex items-start', className)}>
      <MousePointer2 className="size-4" style={{ color: `hsl(${hue} 80% 70%)`, fill: `hsl(${hue} 80% 70%)` }} />
      <span
        className="ml-3 mt-3 rounded-[8px] px-1.5 py-0.5 text-[11px] font-medium text-bg"
        style={{ background: `hsl(${hue} 80% 70%)` }}
      >
        {name}
      </span>
    </div>
  )
}

function CollabVisual(service: Service) {
  const note = service.highlights.find((highlight) => highlight.kind === 'note')
  return (
    <div className="absolute inset-0 p-6 pb-0">
      <div className="depth relative h-[calc(100%+2px)] overflow-hidden rounded-t-[16px] bg-bg/50 p-5">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-28 rounded-[4px] bg-white/[0.12]" />
          <div className="ml-auto flex">
            <Monogram initials="MC" hue={250} className="ring-2 ring-surface" />
            <Monogram initials="DO" hue={170} className="-ml-2 ring-2 ring-surface" />
            <Monogram initials="SM" hue={20} className="-ml-2 ring-2 ring-surface" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          <div className="h-2 w-[92%] rounded-[4px] bg-white/[0.08]" />
          <div className="h-2 w-[76%] rounded-[4px] bg-white/[0.08]" />
          <div className="h-2 w-[84%] rounded-[4px] bg-accent/30" />
          <div className="h-2 w-[60%] rounded-[4px] bg-white/[0.08]" />
          <div className="h-2 w-[70%] rounded-[4px] bg-white/[0.08]" />
        </div>
        {note && (
          <div className="depth absolute bottom-5 left-5 inline-flex max-w-[280px] items-start gap-2 rounded-[12px] bg-surface-2 p-2.5">
            <Monogram initials="SM" hue={20} className="size-5 text-[9px]" />
            <p className="text-[11px] leading-snug text-muted">{note.label}</p>
          </div>
        )}
        <Cursor name="Maya" hue={250} className="left-[42%] top-[34%] animate-cursor-a" />
        <Cursor name="Daniel" hue={170} className="left-[72%] top-[22%] animate-cursor-b" />
      </div>
    </div>
  )
}

function AutomationVisual(service: Service) {
  const flow = service.highlights.filter((highlight) => highlight.kind === 'flow')
  const animate = canAnimateOnMount()
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <ol className="relative flex w-full max-w-[260px] flex-col gap-6">
        <svg aria-hidden className="absolute left-[19px] top-6 h-[calc(100%-48px)] w-px overflow-visible">
          <line x1="0.5" y1="0" x2="0.5" y2="100%" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeDasharray="4 6" className="animate-dash" strokeLinecap="round" />
        </svg>
        {flow.map((step, i) => (
          <motion.li
            key={step.id}
            initial={animate ? { opacity: 0, x: -8 } : false}
            whileInView={animate ? { opacity: 1, x: 0 } : undefined}
            viewport={{ once: true }}
            transition={{ delay: i * 0.15, duration: 0.5 }}
            className="depth relative flex h-11 items-center gap-3 rounded-[14px] bg-bg/60 pl-3 pr-4 text-[13px] backdrop-blur"
          >
            <span
              className="round size-3 shrink-0 ring-4 ring-surface"
              style={{ background: step.colour || 'var(--color-accent)', boxShadow: `0 0 16px ${step.colour || '#ff7a45'}66` }}
            />
            {step.label}
          </motion.li>
        ))}
      </ol>
    </div>
  )
}

function AnalyticsVisual(service: Service) {
  const bars = [38, 52, 44, 68, 60, 82, 74, 96, 88, 100]
  const stat = service.highlights.find((highlight) => highlight.kind === 'stat')
  const animate = canAnimateOnMount()
  return (
    <div className="absolute inset-0 flex items-end p-6">
      <div className="flex h-[78%] w-full items-end gap-2">
        {bars.map((b, i) => (
          <motion.div
            key={i}
            className="flex-1 origin-bottom rounded-[6px] bg-gradient-to-t from-accent/30 to-accent"
            style={{ height: `${b}%` }}
            initial={animate ? { scaleY: 0.1, opacity: 0.4 } : false}
            whileInView={animate ? { scaleY: 1, opacity: 1 } : undefined}
            viewport={{ once: true }}
            transition={{ delay: 0.2 + i * 0.06, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ))}
      </div>
      {stat && (
        <div className="depth absolute left-6 top-6 rounded-[10px] bg-surface-2 px-2.5 py-1.5 text-[11px] text-muted">
          {stat.label} <span className="ml-1 text-accent-2">{stat.value}</span>
        </div>
      )}
    </div>
  )
}

const APP_TONES: Record<string, { hue: number; sat: number }> = {
  GitHub: { hue: 0, sat: 0 },
  Slack: { hue: 300, sat: 60 },
  Figma: { hue: 10, sat: 80 },
  Linear: { hue: 240, sat: 70 },
  Notion: { hue: 0, sat: 0 },
  Zoom: { hue: 215, sat: 80 },
  Stripe: { hue: 250, sat: 75 },
  Sentry: { hue: 275, sat: 50 },
  Vercel: { hue: 0, sat: 0 },
  Intercom: { hue: 225, sat: 85 },
  Jira: { hue: 210, sat: 90 },
  Drive: { hue: 45, sat: 90 },
}

function IntegrationsVisual(service: Service) {
  const apps = service.highlights.filter((highlight) => highlight.kind === 'app')
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div className="grid grid-cols-6 gap-3">
        {apps.map((app, i) => {
          const tone = APP_TONES[app.label] ?? { hue: 220, sat: 40 }
          return (
            <div
              key={app.id}
              title={app.label}
              className="depth relative grid size-13 place-items-center rounded-[16px] text-[17px] font-semibold animate-float"
              style={{
                animationDelay: `${(i % 6) * 0.4}s`,
                color: `hsl(${tone.hue} ${tone.sat}% ${tone.sat === 0 ? 88 : 74}%)`,
                background: `linear-gradient(180deg, hsl(${tone.hue} ${tone.sat}% ${tone.sat === 0 ? 40 : 55}% / 0.18), hsl(${tone.hue} ${tone.sat}% 30% / 0.06))`,
              }}
            >
              {app.value || app.label[0]}
            </div>
          )
        })}
      </div>
    </div>
  )
}
