import { ShieldCheck } from 'lucide-react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { RevealLi } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { items, micro, type Section, type SecurityPoint } from '../lib/site'

export function Security({ section }: { section: Section }) {
  const points = items<SecurityPoint>(section)
  if (points.length === 0) return null
  const note = micro(section, 'note')

  return (
    <section
      id={ANCHORS.security}
      className={cx('scroll-mt-24 border-t border-line py-24 sm:py-32', backgroundClass(section.background))}
    >
      <Container>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <SectionHeading
            eyebrow={section.eyebrow}
            title={section.heading}
            description={section.subheading}
            align="left"
            className="lg:sticky lg:top-28 lg:self-start"
          />
          <div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {points.map((point, index) => (
                <RevealLi
                  key={point.id}
                  delay={(index % 2) * 0.06}
                  className="depth relative flex h-full flex-col rounded-card-sm bg-surface p-5 shadow-glow"
                >
                  <span className="grid size-9 place-items-center rounded-[11px] bg-accent/10 text-accent">
                    <ShieldCheck className="size-4.5" />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight">{point.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{point.description}</p>
                </RevealLi>
              ))}
            </ul>
            {note && <p className="mt-5 text-[13px] text-faint">{note}</p>}
          </div>
        </div>
      </Container>
    </section>
  )
}
