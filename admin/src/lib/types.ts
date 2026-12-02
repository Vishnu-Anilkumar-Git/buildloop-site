export type Row = Record<string, unknown>

export type MicrocopySpec = { key: string; label: string; max_length: number; default: string }

export type Section = {
  id: number
  key: string
  enabled: boolean
  order: number
  eyebrow: string
  heading: string
  heading_highlight: string
  subheading: string
  layout_variant: string
  background: string
  cta_label: string
  cta_url: string
  image: string | null
  image_alt: string
  microcopy: Record<string, string>
  item_count: number
  published_item_count: number
  status: 'live' | 'hidden' | 'empty'
  item_kind: string
}

export type SectionMeta = {
  key: string
  label: string
  description: string
  layout_variants: { value: string; label: string }[]
  default_layout: string
  backgrounds: { value: string; label: string }[]
  show_eyebrow: boolean
  show_heading: boolean
  show_subheading: boolean
  show_cta: boolean
  heading_max_length: number
  chrome: boolean
  microcopy: MicrocopySpec[]
}

export type Settings = {
  company_name: string
  tagline: string
  logo: string | null
  logo_alt: string
  favicon: string | null
  whatsapp_number: string
  whatsapp_message: string
  whatsapp_enabled: boolean
  email: string
  phone: string
  location: string
  footer_legal_text: string
  announcement_text: string
  announcement_url: string
  announcement_enabled: boolean
  announcement_starts_at: string | null
  announcement_ends_at: string | null
  brand_primary: string
  brand_accent: string
  font_choice: string
  seo_title: string
  seo_description: string
  seo_og_image: string | null
  header_cta_label: string
  header_cta_url: string
  header_secondary_label: string
  header_secondary_url: string
  chat_enabled: boolean
  chat_title: string
  chat_greeting: string
  brand_contrast: {
    page_background: string
    minimum_ratio: number
    primary: { colour: string; ratio: number; valid: boolean }
    accent: { colour: string; ratio: number; valid: boolean }
    problems: string[]
  }
}

export type HealthIssue = {
  code: string
  severity: 'error' | 'warning' | 'info'
  message: string
  section?: string
  object_id?: number
  screen?: string
}

export type Health = {
  generated_at: string
  counts: { error: number; warning: number; info: number }
  issues: HealthIssue[]
}

export type Summary = {
  sections: { total: number; live: number }
  leads: { total: number; new: number; last_24h: number }
  testimonials: { total: number; published: number; pending_permission: number }
  health: { error: number; warning: number; info: number }
}

export type FontOption = { value: string; label: string }

export type ContrastReport = {
  page_background: string
  minimum_ratio: number
  primary: { colour: string; ratio: number; valid: boolean }
  accent: { colour: string; ratio: number; valid: boolean }
  problems: string[]
}
