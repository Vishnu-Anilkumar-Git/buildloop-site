import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { RevealLi } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { items, type ProcessStep, type Section } from '../lib/site'

export function Steps({ section }: { section: Section }) {
  const steps = items<ProcessStep>(section)

  return (
    <section
      id={ANCHORS.process}
      className={cx('scroll-mt-24 border-t border-line py-24 sm:py-32', backgroundClass(section.background))}
    >
      <Container>
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />
        <ol className="relative mt-14 grid gap-6 md:grid-cols-3">
          <div aria-hidden className="absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-transparent via-line-strong to-transparent md:block" />
          {steps.map((step, i) => (
            <RevealLi
              key={step.id}
              delay={i * 0.1}
              className="relative flex flex-col items-start gap-5 md:items-center md:text-center"
            >
              <span className="depth relative grid size-12 place-items-center rounded-[16px] bg-surface text-[15px] font-semibold tabular-nums text-fg">
                {step.number}
              </span>
              <div>
                <h3 className="text-[17px] font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-muted">{step.description}</p>
              </div>
            </RevealLi>
          ))}
        </ol>
      </Container>
    </section>
  )
}
