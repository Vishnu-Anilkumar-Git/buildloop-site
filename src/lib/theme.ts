// Applies brand colours, the chosen font and SEO metadata from the payload.
// Called once when the site data arrives, so no brand value is baked into the
// build.

import type { SiteInfo } from './site'

const FONT_LINK_ID = 'brand-font'

function setMeta(attribute: 'name' | 'property', key: string, value: string) {
  if (!value) return
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', value)
}

function setFont(fontFamily: string) {
  const existing = document.getElementById(FONT_LINK_ID)
  if (!fontFamily) {
    existing?.remove()
    return
  }
  const href = `https://fonts.googleapis.com/css2?family=${fontFamily}&display=swap`
  if (existing instanceof HTMLLinkElement && existing.href === href) return
  existing?.remove()
  const link = document.createElement('link')
  link.id = FONT_LINK_ID
  link.rel = 'stylesheet'
  link.href = href
  link.crossOrigin = 'anonymous'
  document.head.appendChild(link)
}

export function applyTheme(site: SiteInfo): void {
  const root = document.documentElement
  root.style.setProperty('--color-accent', site.brand.primary)
  root.style.setProperty('--color-accent-2', site.brand.accent)
  root.style.setProperty('--font-sans', site.brand.font_stack)
  setFont(site.brand.font_family)

  document.title = site.seo.title
  setMeta('name', 'description', site.seo.description)
  setMeta('property', 'og:title', site.seo.title)
  setMeta('property', 'og:description', site.seo.description)
  setMeta('property', 'og:type', 'website')
  if (site.seo.og_image.url) setMeta('property', 'og:image', site.seo.og_image.url)

  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon && site.favicon.url) {
    icon.href = site.favicon.url
    icon.type = site.favicon.url.endsWith('.svg') ? 'image/svg+xml' : ''
  }
}
