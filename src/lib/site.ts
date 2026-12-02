// Types and loader for GET /api/v1/site/.
//
// Every visible string on the page arrives in this payload. Nothing here
// invents copy: defaults exist only so a missing field cannot crash a block.

export type Image = { url: string; alt: string }

export type NavItem = { id: number; label: string; url: string }
export type HeroBadge = { id: number; label: string; url: string }
export type ClientLogo = { id: number; name: string; mark: string; image: Image }

export type Highlight = {
  id: number
  kind: 'note' | 'flow' | 'app' | 'stat'
  label: string
  value: string
  colour: string
}

export type Service = {
  id: number
  title: string
  description: string
  visual: 'collab' | 'automation' | 'analytics' | 'integrations'
  span: number
  image: Image
  highlights: Highlight[]
}

export type Project = {
  id: number
  title: string
  client: string
  summary: string
  case_study_url: string
  cover: Image
  is_sample: boolean
}

export type SecurityPoint = { id: number; title: string; description: string }

export type ProcessStep = { id: number; title: string; description: string; number: number }
export type ShowcaseTab = { id: number; title: string; description: string; panel: 'inbox' | 'board' | 'report' }
export type Stat = { id: number; value: number; decimals: number; suffix: string; label: string }
export type TestimonialItem = {
  id: number
  quote: string
  name: string
  role: string
  hue: number
  avatar: Image
}
export type PricingFeature = { id: number; label: string }

export type PricingPackage = {
  id: number
  name: string
  description: string
  price_monthly: string
  price_yearly: string
  price_on_request: boolean
  billing_note: string
  is_popular: boolean
  cta_label: string
  cta_url: string
  features: PricingFeature[]
}

export type FaqItem = { id: number; question: string; answer: string }

export type FormField = {
  id: number
  key: string
  label: string
  placeholder: string
  input_type: 'text' | 'email' | 'tel' | 'textarea'
  required: boolean
  maps_to: string
}

export type FooterLink = { id: number; label: string; url: string }
export type FooterColumn = { id: number; title: string; links: FooterLink[] }
export type SocialLink = { id: number; platform: string; label: string; url: string }

export type SiteInfo = {
  company_name: string
  tagline: string
  logo: Image
  favicon: Image
  contact: { email: string; phone: string; location: string }
  whatsapp: { enabled: boolean; number: string; message: string }
  announcement: {
    enabled: boolean
    text: string
    url: string
    starts_at: string | null
    ends_at: string | null
  }
  brand: {
    primary: string
    accent: string
    font: string
    font_family: string
    font_stack: string
  }
  header: {
    cta: { label: string; url: string } | null
    secondary: { label: string; url: string } | null
  }
  footer: { legal: string; social: SocialLink[] }
  chat: { enabled: boolean; title: string; greeting: string; questions: string[] }
  form: { submit_label: string; success_message: string; error_message: string }
  seo: { title: string; description: string; og_image: Image }
}

export type Section = {
  key: string
  label: string
  enabled: boolean
  disabled: boolean
  chrome: boolean
  order: number
  layout: string
  background: 'dark' | 'tint' | 'raised' | 'brand'
  eyebrow: string
  heading: string
  heading_highlight: string
  subheading: string
  cta: { label: string; url: string } | null
  image: Image
  microcopy: Record<string, string>
  items: unknown[]
  empty: boolean
}

export type SiteData = {
  version: string
  preview: boolean
  site: SiteInfo
  sections: Section[]
}

export class SiteError extends Error {}

// A static build (GitHub Pages) has no content service. The deploy workflow
// sets VITE_STATIC_SITE=1 and `manage.py export_site` writes public/site.json,
// which the page falls back to when /api/v1/site/ is not there.
export const STATIC_SITE = import.meta.env.VITE_STATIC_SITE === '1'

export async function loadSite(previewToken?: string | null): Promise<SiteData> {
  // A static build reads its snapshot first: there is no API to call, and
  // asking for one only logs a failed request in the console. Preview links
  // always need the live API, since a snapshot cannot show hidden sections.
  if (STATIC_SITE && !previewToken) {
    const snapshot = await fetchSnapshot()
    if (snapshot) return snapshot
  }
  const query = previewToken ? `?preview=${encodeURIComponent(previewToken)}` : ''
  return fetchSite(query)
}

async function fetchSite(query: string): Promise<SiteData> {
  const response = await fetch(`/api/v1/site/${query}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) {
    let detail = ''
    try {
      const body = (await response.json()) as { error?: string }
      detail = body?.error ?? ''
    } catch {
      detail = ''
    }
    throw new SiteError(detail || `The site content could not be loaded (${response.status}).`)
  }
  return (await response.json()) as SiteData
}

async function fetchSnapshot(): Promise<SiteData | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}site.json`, {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return null
    const data = (await response.json()) as SiteData
    if (!data || !data.site || !Array.isArray(data.sections)) return null
    return { ...data, preview: false }
  } catch {
    return null
  }
}

export function items<T>(section: Section): T[] {
  return (section.items ?? []) as T[]
}

export function micro(section: Section, key: string, fallback = ''): string {
  const value = section.microcopy?.[key]
  return typeof value === 'string' && value.length > 0 ? value : fallback
}
