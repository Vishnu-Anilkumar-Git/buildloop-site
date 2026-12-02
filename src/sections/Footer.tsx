import type { CSSProperties } from 'react'

import { backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Logo } from '../components/Logo'
import { cx } from '../lib/cx'
import { safeHref } from '../lib/links'
import { items, type FooterColumn, type Section, type SiteInfo } from '../lib/site'

const socialPaths: Record<string, string> = {
  x: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  github:
    'M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.05.78 2.12v3.15c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z',
  linkedin:
    'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z',
}

export function Footer({ section, site }: { section: Section; site: SiteInfo }) {
  const columns = items<FooterColumn>(section)

  return (
    <footer className={cx('pb-10 pt-20', backgroundClass(section.background))}>
      <Container>
        <div
          className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:[grid-template-columns:1.4fr_repeat(var(--footer-cols),minmax(0,1fr))] md:gap-12"
          style={
            columns.length > 0
              ? ({ '--footer-cols': columns.length } as CSSProperties)
              : undefined
          }
        >
          <div className="col-span-2 sm:col-span-3 md:col-span-1">
            <Logo name={site.company_name} image={site.logo} />
            {section.subheading && (
              <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-muted">{section.subheading}</p>
            )}
          </div>
          {columns.map((column) => (
            <div key={column.id}>
              <p className="text-[13px] font-medium text-fg">{column.title}</p>
              <ul className="mt-2 flex flex-col sm:mt-4">
                {column.links.map((link) => {
                  const href = safeHref(link.url)
                  return (
                    <li key={link.id}>
                      {href ? (
                        <a
                          href={href}
                          className="inline-flex min-h-11 items-center text-[14px] text-muted transition-colors hover:text-fg lg:min-h-0 lg:py-1.5"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <span className="inline-flex min-h-11 items-center text-[14px] text-muted lg:min-h-0 lg:py-1.5">
                          {link.label}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col-reverse items-start justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
          {site.footer.legal && <p className="text-[13px] text-faint">{site.footer.legal}</p>}
          <div className="flex items-center gap-1">
            {site.footer.social.map((social) => (
              <a
                key={social.id}
                href={safeHref(social.url)}
                aria-label={social.label}
                rel="noopener noreferrer"
                className="grid size-11 place-items-center rounded-[11px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
                  <path d={socialPaths[social.platform] ?? ''} />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </Container>
    </footer>
  )
}
