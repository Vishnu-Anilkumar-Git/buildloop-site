import { safeHref } from '../lib/links'
import type { SiteInfo } from '../lib/site'
import { Container } from './Container'

// The announcement bar is off by default, so the template's layout is
// unchanged until an admin enables it and gives it text. The date window is
// already applied server-side; this only renders what the API marked live.
export function Announcement({ site }: { site: SiteInfo }) {
  const { enabled, text, url } = site.announcement
  if (!enabled || !text) return null

  const href = safeHref(url)
  const content = <span className="truncate text-[13px] text-fg/90">{text}</span>

  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex h-10 items-center border-b border-line bg-surface/90 backdrop-blur-xl">
      <Container className="flex items-center justify-center">
        {href ? (
          <a href={href} className="inline-flex items-center gap-2 hover:underline">
            {content}
          </a>
        ) : (
          content
        )}
      </Container>
    </div>
  )
}
