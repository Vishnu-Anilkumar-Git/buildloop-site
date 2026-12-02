import { useMemo, useState } from 'react'

import { SettingsFields, type SettingDef } from '../components/SettingsFields'
import { Banner, Button, Card, Pill, SelectField, TextField } from '../components/ui'
import { api, fieldErrors } from '../lib/api'
import { MIN_RATIO, PAGE_BACKGROUND, contrastRatio, problemsFor } from '../lib/contrast'
import { useApi } from '../lib/hooks'
import type { Settings } from '../lib/types'

const IDENTITY: SettingDef[] = [
  { name: 'company_name', label: 'Company name', maxLength: 80 },
  { name: 'tagline', label: 'Tagline', maxLength: 120 },
  { name: 'logo', label: 'Logo', type: 'image' },
  { name: 'logo_alt', label: 'Logo alt text', maxLength: 160, hint: 'Required once a logo is set.' },
  { name: 'favicon', label: 'Favicon', type: 'image' },
]

const CONTACT: SettingDef[] = [
  { name: 'email', label: 'Contact email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'location', label: 'Location', maxLength: 120 },
]

const SEO: SettingDef[] = [
  { name: 'seo_title', label: 'Default SEO title', maxLength: 60 },
  { name: 'seo_description', label: 'Default SEO description', type: 'textarea', maxLength: 160 },
  { name: 'seo_og_image', label: 'Default social image', type: 'image' },
]

const ANNOUNCEMENT: SettingDef[] = [
  { name: 'announcement_text', label: 'Announcement text', maxLength: 120 },
  { name: 'announcement_url', label: 'Announcement link', maxLength: 500 },
  { name: 'announcement_enabled', label: 'Show the announcement bar', type: 'toggle' },
  {
    name: 'announcement_starts_at',
    label: 'Starts at',
    maxLength: 25,
    placeholder: '2026-12-01T09:00',
    hint: 'ISO date and time, or blank for always.',
  },
  {
    name: 'announcement_ends_at',
    label: 'Ends at',
    maxLength: 25,
    placeholder: '2026-12-08T18:00',
    hint: 'ISO date and time, or blank for never.',
  },
]

export function BrandTheme({ maxUploadMb }: { maxUploadMb: number }) {
  const loaded = useApi<Settings>('/api/v1/admin/settings/')
  const fonts = useApi<{ fonts: { value: string; label: string }[] }>('/api/v1/admin/schema/')
  const [draft, setDraft] = useState<Settings | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const current = draft ?? loaded.data

  const problems = useMemo(() => {
    if (!current) return []
    return problemsFor(current.brand_primary || '', current.brand_accent || '')
  }, [current])

  if (!current) {
    return loaded.error ? <Banner tone="error">{loaded.error}</Banner> : <p className="muted">Loading…</p>
  }

  function patch(next: Partial<Settings>) {
    setDraft({ ...current, ...next } as Settings)
  }

  async function save() {
    if (!current) return
    if (problems.length) {
      setMessage('Fix the colour contrast before saving.')
      return
    }
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      const updated = await api.patch<Settings>('/api/v1/admin/settings/', {
        company_name: current.company_name,
        tagline: current.tagline,
        logo: current.logo,
        logo_alt: current.logo_alt,
        favicon: current.favicon,
        brand_primary: current.brand_primary,
        brand_accent: current.brand_accent,
        font_choice: current.font_choice,
        seo_title: current.seo_title,
        seo_description: current.seo_description,
        seo_og_image: current.seo_og_image,
        announcement_text: current.announcement_text,
        announcement_url: current.announcement_url,
        announcement_enabled: current.announcement_enabled,
        announcement_starts_at: current.announcement_starts_at || null,
        announcement_ends_at: current.announcement_ends_at || null,
        email: current.email,
        phone: current.phone,
        location: current.location,
      })
      setDraft(updated)
      setMessage('Saved.')
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setMessage(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  const primaryRatio = current.brand_primary ? contrastRatio(PAGE_BACKGROUND, current.brand_primary) : 0
  const accentRatio = current.brand_accent ? contrastRatio(PAGE_BACKGROUND, current.brand_accent) : 0

  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Brand &amp; theme</h1>
          <p>Logo, the two brand colours, the font, defaults for SEO and the announcement bar.</p>
        </div>
        <Button variant="primary" onClick={() => void save()} disabled={saving || problems.length > 0}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>

      {message && <Banner tone={Object.keys(errors).length ? 'error' : 'ok'}>{message}</Banner>}

      <Card title="Identity">
        <SettingsFields defs={IDENTITY} draft={current} errors={errors} onChange={patch} maxUploadMb={maxUploadMb} />
      </Card>

      <Card title="Brand colours" description="Both colours are used as text on the dark page, so both must clear WCAG AA.">
        <div className="grid two">
          <TextField
            label="Primary colour"
            value={current.brand_primary}
            maxLength={7}
            hint="#rrggbb. Used for eyebrows, links and accents."
            error={errors.brand_primary?.[0]}
            onChange={(value) => patch({ brand_primary: value })}
          />
          <TextField
            label="Accent colour"
            value={current.brand_accent}
            maxLength={7}
            hint="#rrggbb. Used for the highlighted headline word and badges."
            error={errors.brand_accent?.[0]}
            onChange={(value) => patch({ brand_accent: value })}
          />
        </div>

        <div className="swatch" style={{ marginTop: 12 }}>
          <div className="chip">
            <span className="dot" style={{ background: current.brand_primary }} />
            Primary {current.brand_primary} · {primaryRatio}:1
            <Pill tone={primaryRatio >= MIN_RATIO ? 'live' : 'error'}>
              {primaryRatio >= MIN_RATIO ? 'AA pass' : 'AA fail'}
            </Pill>
          </div>
          <div className="chip">
            <span className="dot" style={{ background: current.brand_accent }} />
            Accent {current.brand_accent} · {accentRatio}:1
            <Pill tone={accentRatio >= MIN_RATIO ? 'live' : 'error'}>
              {accentRatio >= MIN_RATIO ? 'AA pass' : 'AA fail'}
            </Pill>
          </div>
          <div
            className="chip"
            style={{
              gridColumn: '1 / -1',
              background: PAGE_BACKGROUND,
              borderRadius: 8,
              padding: '10px 12px',
              display: 'block',
            }}
          >
            <div style={{ color: current.brand_primary, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Eyebrow label
            </div>
            <div style={{ marginTop: 6, fontSize: 20, fontWeight: 600 }}>
              A calm workspace for{' '}
              <span
                style={{
                  background: `linear-gradient(100deg, #ffffff 0%, ${current.brand_accent} 100%)`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                teams
              </span>
            </div>
            <div style={{ color: '#a89e97', fontSize: 12, marginTop: 4 }}>
              Body copy stays muted. Ratio minimum {MIN_RATIO}:1 against {PAGE_BACKGROUND}.
            </div>
          </div>
        </div>

        {problems.length > 0 && (
          <Banner tone="error">
            <strong>Saving is blocked:</strong>
            <ul style={{ margin: '6px 0 0 18px' }}>
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </Banner>
        )}
        {problems.length === 0 && <Banner tone="ok">Both colours pass AA against the page background.</Banner>}
      </Card>

      <Card title="Font" description="Only fonts that actually load are offered. The template default falls back to the system UI stack.">
        <SelectField
          label="Font family"
          value={current.font_choice}
          options={fonts.data?.fonts ?? [{ value: current.font_choice, label: current.font_choice }]}
          error={errors.font_choice?.[0]}
          onChange={(value) => patch({ font_choice: value })}
        />
      </Card>

      <Card title="Default SEO" description="Used by the page head and the social preview.">
        <SettingsFields defs={SEO} draft={current} errors={errors} onChange={patch} maxUploadMb={maxUploadMb} />
      </Card>

      <Card title="Announcement bar" description="Shown at the top of the page while it is enabled and inside its dates.">
        <SettingsFields
          defs={ANNOUNCEMENT}
          draft={current}
          errors={errors}
          onChange={patch}
          maxUploadMb={maxUploadMb}
        />
      </Card>

      <Card title="Contact details">
        <SettingsFields defs={CONTACT} draft={current} errors={errors} onChange={patch} maxUploadMb={maxUploadMb} />
      </Card>
    </>
  )
}
