import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Monogram } from '../components/DashboardMock'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { items, type Section, type TestimonialItem } from '../lib/site'

export function Testimonials({ section }: { section: Section }) {
  const testimonials = items<TestimonialItem>(section)
  if (testimonials.length === 0) return null

  return (
    <section
      id={ANCHORS.testimonials}
      className={cx('scroll-mt-24 border-t border-line py-24 sm:py-32', backgroundClass(section.background))}
    >
      <Container>
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((testimonial, i) => (
            <Reveal key={testimonial.id} delay={(i % 3) * 0.08} className="h-full">
              <figure className="depth relative flex h-full flex-col justify-between rounded-card bg-surface p-6 shadow-glow">
                <blockquote className="text-pretty text-[15px] leading-relaxed text-fg/90">“{testimonial.quote}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  {testimonial.avatar.url ? (
                    <img
                      src={testimonial.avatar.url}
                      alt={testimonial.avatar.alt}
                      className="round size-9 shrink-0 object-cover"
                      width={36}
                      height={36}
                      loading="lazy"
                    />
                  ) : (
                    <Monogram
                      initials={testimonial.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')}
                      hue={testimonial.hue}
                      className="size-9 text-[12px]"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium">{testimonial.name}</p>
                    <p className="truncate text-[13px] text-muted">{testimonial.role}</p>
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}
