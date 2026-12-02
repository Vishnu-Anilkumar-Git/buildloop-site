import type { ReactElement } from 'react'

import { backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { cx } from '../lib/cx'
import { items, type ClientLogo, type Section } from '../lib/site'

// Geometric marks are an icon set, chosen per client in the admin. A client
// can override theirs with an uploaded image.
const marks: Record<string, ReactElement> = {
  circle: <circle cx="12" cy="12" r="7" />,
  triangle: <path d="M12 4 20 19H4z" />,
  sun: <path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />,
  wave: <path d="M3 14c3-5 6-5 9 0s6 5 9 0" />,
  pin: <path d="M12 4v16M6 10c0 4 3 6 6 6s6-2 6-6" />,
  orbit: <path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 12c3-6 15-6 18 0" />,
  meridian: <path d="M4 12h16M12 4c-4 4-4 12 0 16M12 4c4 4 4 12 0 16" />,
  quill: <path d="M5 19c6-1 10-6 14-14-5 1-10 5-12 11l-2 3z" />,
}

export function LogoCloud({ section }: { section: Section }) {
  const logos = items<ClientLogo>(section)
  if (logos.length === 0) return null
  const doubled = [...logos, ...logos]

  return (
    <section id="clients" className={cx('py-12', backgroundClass(section.background))}>
      <Container>
        {section.eyebrow && (
          <Reveal>
            <p className="text-center text-[13px] text-faint">{section.eyebrow}</p>
          </Reveal>
        )}
        <div className="section-mask relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
          <ul className="flex w-max animate-marquee items-center gap-14 pr-14 hover:[animation-play-state:paused]">
            {doubled.map((logo, index) => (
              <li
                key={`${logo.id}-${index}`}
                className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-fg/45"
              >
                {logo.image.url ? (
                  <img
                    src={logo.image.url}
                    alt={logo.image.alt}
                    className="size-5 object-contain"
                    width={20}
                    height={20}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {marks[logo.mark] ?? marks.circle}
                  </svg>
                )}
                {logo.name}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}
