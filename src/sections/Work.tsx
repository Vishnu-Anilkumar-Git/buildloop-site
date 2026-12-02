import { ArrowUpRight } from 'lucide-react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { safeHref } from '../lib/links'
import { items, micro, type Project, type Section } from '../lib/site'

const BAR_HEIGHTS = [
  [42, 68, 54, 86],
  [72, 48, 90, 62],
  [56, 84, 46, 74],
]

// The cover art is decorative: no invented screenshot, no client logo. When a
// real cover image is uploaded in the admin it replaces this panel.
function CoverArt({ index }: { index: number }) {
  const bars = BAR_HEIGHTS[index % BAR_HEIGHTS.length]
  return (
    <div aria-hidden className="block-bg-brand absolute inset-0">
      <div className="grid-lines absolute inset-0 opacity-60" />
      <div className="absolute inset-x-8 bottom-8 flex h-[46%] items-end gap-2">
        {bars.map((height, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-[6px] bg-gradient-to-t from-accent/25 to-accent/80"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
      <span className="absolute right-5 top-4 text-[12px] tabular-nums text-fg/45">
        {String(index + 1).padStart(2, '0')}
      </span>
    </div>
  )
}

export function Work({ section }: { section: Section }) {
  const projects = items<Project>(section)
  if (projects.length === 0) return null
  const badge = micro(section, 'badge_label', 'Sample project')
  const linkLabel = micro(section, 'link_label', 'Read the case study')

  return (
    <section id={ANCHORS.work} className={cx('scroll-mt-24 border-t border-line py-24 sm:py-32', backgroundClass(section.background))}>
      <Container>
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project, index) => {
            const href = safeHref(project.case_study_url)
            return (
              <Reveal key={project.id} delay={(index % 3) * 0.08} className="h-full">
                <article className="depth group relative flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-glow transition-colors duration-300 hover:[--depth-edge:rgb(255_236_224/0.22)]">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    {project.cover.url ? (
                      <img
                        src={project.cover.url}
                        alt={project.cover.alt}
                        width={800}
                        height={500}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <CoverArt index={index} />
                    )}
                    {project.is_sample && (
                      <span className="depth absolute left-4 top-4 inline-flex min-h-7 items-center rounded-[8px] bg-bg/80 px-2.5 text-[12px] font-medium text-fg/90 backdrop-blur">
                        {badge}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    {project.client && <p className="text-[13px] text-faint">{project.client}</p>}
                    <h3 className="mt-1 text-[18px] font-semibold tracking-tight">{project.title}</h3>
                    <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-muted">{project.summary}</p>
                    {href && (
                      <a
                        href={href}
                        className="mt-5 inline-flex min-h-11 items-center gap-1.5 self-start text-[14px] font-medium text-accent-2 hover:underline"
                      >
                        {linkLabel}
                        <ArrowUpRight className="size-4" />
                      </a>
                    )}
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
