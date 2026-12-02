import { useState } from 'react'

import { ResourcePage } from '../components/ResourcePage'
import { SettingsFields, type SettingDef } from '../components/SettingsFields'
import { Banner, Button, Card, EmptyNote, TextField } from '../components/ui'
import { api, fieldErrors } from '../lib/api'
import { useApi } from '../lib/hooks'
import { ITEM_CONFIGS } from '../lib/resources'
import { useSettingsDraft } from '../lib/useSettings'

const HEADER: SettingDef[] = [
  { name: 'header_cta_label', label: 'Header button label', maxLength: 40 },
  { name: 'header_cta_url', label: 'Header button link', maxLength: 500 },
  { name: 'header_secondary_label', label: 'Second button label', maxLength: 40, hint: 'Usually "Sign in".' },
  { name: 'header_secondary_url', label: 'Second button link', maxLength: 500 },
  { name: 'footer_legal_text', label: 'Footer legal line', maxLength: 160 },
]

const FLOATING: SettingDef[] = [
  { name: 'whatsapp_enabled', label: 'Show the WhatsApp button', type: 'toggle' },
  {
    name: 'whatsapp_number',
    label: 'WhatsApp number',
    maxLength: 32,
    hint: '7-15 digits including the country code, no plus needed.',
  },
  {
    name: 'whatsapp_message',
    label: 'Prefilled message',
    type: 'textarea',
    maxLength: 200,
    hint: 'Opens wa.me with this text already typed.',
  },
  { name: 'chat_enabled', label: 'Enable the chat widget', type: 'toggle' },
  { name: 'chat_title', label: 'Chat title', maxLength: 40 },
  { name: 'chat_greeting', label: 'Chat greeting', type: 'textarea', maxLength: 200 },
]

function PageHead({
  title,
  description,
  onSave,
  saving,
  blocked,
}: {
  title: string
  description: string
  onSave: () => void
  saving: boolean
  blocked?: boolean
}) {
  return (
    <div className="page-head">
      <div>
        <h1 style={{ fontSize: 20 }}>{title}</h1>
        <p>{description}</p>
      </div>
      <Button variant="primary" onClick={onSave} disabled={saving || blocked}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  )
}

export function HeaderFooter({ maxUploadMb }: { maxUploadMb: number }) {
  const settings = useSettingsDraft()
  if (!settings.current) {
    return settings.loadError ? <Banner tone="error">{settings.loadError}</Banner> : <p className="muted">Loading…</p>
  }
  return (
    <>
      <PageHead
        title="Header & footer"
        description="Navigation, header buttons, footer columns, links, social icons and the legal line."
        onSave={() => void settings.save(['header_cta_label', 'header_cta_url', 'header_secondary_label', 'header_secondary_url', 'footer_legal_text'])}
        saving={settings.saving}
      />
      {settings.message && (
        <Banner tone={Object.keys(settings.errors).length ? 'error' : 'ok'}>{settings.message}</Banner>
      )}
      <Card title="Header buttons">
        <SettingsFields
          defs={HEADER.filter((def) => def.name !== 'footer_legal_text')}
          draft={settings.current}
          errors={settings.errors}
          onChange={settings.patch}
          maxUploadMb={maxUploadMb}
        />
      </Card>
      <ResourcePage config={{ ...ITEM_CONFIGS['nav-items'], maxUploadMb }} />
      <ResourcePage config={{ ...ITEM_CONFIGS['footer-columns'], maxUploadMb }} />
      <Card title="Legal line">
        <SettingsFields
          defs={HEADER.filter((def) => def.name === 'footer_legal_text')}
          draft={settings.current}
          errors={settings.errors}
          onChange={settings.patch}
          maxUploadMb={maxUploadMb}
        />
      </Card>
      <ResourcePage config={{ ...ITEM_CONFIGS['social-links'], maxUploadMb }} />
    </>
  )
}

export function Floating({ maxUploadMb }: { maxUploadMb: number }) {
  const settings = useSettingsDraft()
  if (!settings.current) {
    return settings.loadError ? <Banner tone="error">{settings.loadError}</Banner> : <p className="muted">Loading…</p>
  }
  return (
    <>
      <PageHead
        title="Floating buttons & chatbot"
        description="The WhatsApp button, the chat widget and the questions it suggests."
        onSave={() =>
          void settings.save([
            'whatsapp_enabled',
            'whatsapp_number',
            'whatsapp_message',
            'chat_enabled',
            'chat_title',
            'chat_greeting',
          ])
        }
        saving={settings.saving}
      />
      {settings.message && (
        <Banner tone={Object.keys(settings.errors).length ? 'error' : 'ok'}>{settings.message}</Banner>
      )}
      <Card title="WhatsApp & chat">
        <SettingsFields
          defs={FLOATING}
          draft={settings.current}
          errors={settings.errors}
          onChange={settings.patch}
          maxUploadMb={maxUploadMb}
        />
      </Card>
      <ResourcePage config={{ ...ITEM_CONFIGS['suggested-questions'], maxUploadMb }} />
    </>
  )
}

type ContactSettings = {
  submit_label: string
  success_message: string
  error_message: string
  notification_email: string
}

export function Forms({ maxUploadMb }: { maxUploadMb: number }) {
  const loaded = useApi<ContactSettings>('/api/v1/admin/contact-settings/')
  const [draft, setDraft] = useState<ContactSettings | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const current = draft ?? loaded.data

  async function save() {
    if (!current) return
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      const updated = await api.patch<ContactSettings>('/api/v1/admin/contact-settings/', current)
      setDraft(updated)
      setMessage('Saved.')
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setMessage(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHead
        title="Forms"
        description="Which fields the lead form shows, whether they are required, and what happens after submit."
        onSave={() => void save()}
        saving={saving}
      />
      {message && <Banner tone={Object.keys(errors).length ? 'error' : 'ok'}>{message}</Banner>}
      <Card title="After submit">
        {current ? (
          <div className="grid two">
            <TextField
              label="Submit button label"
              value={current.submit_label}
              maxLength={40}
              error={errors.submit_label?.[0]}
              onChange={(value) => setDraft({ ...current, submit_label: value })}
            />
            <TextField
              label="Notification email"
              value={current.notification_email}
              type="email"
              hint="Where new leads should be emailed once a mailer is connected."
              error={errors.notification_email?.[0]}
              onChange={(value) => setDraft({ ...current, notification_email: value })}
            />
            <TextField
              label="Success message"
              value={current.success_message}
              maxLength={200}
              error={errors.success_message?.[0]}
              onChange={(value) => setDraft({ ...current, success_message: value })}
            />
            <TextField
              label="Error message"
              value={current.error_message}
              maxLength={200}
              error={errors.error_message?.[0]}
              onChange={(value) => setDraft({ ...current, error_message: value })}
            />
          </div>
        ) : (
          <EmptyNote>Loading…</EmptyNote>
        )}
      </Card>
      <ResourcePage config={{ ...ITEM_CONFIGS['contact-fields'], maxUploadMb }} />
      <Card title="Closing block copy">
        <p className="muted" style={{ margin: 0 }}>
          The heading, subheading, placeholder, disclaimer and success text of the closing block live with
          that block. Open <strong>Home page</strong> and edit the “Closing call to action” section.
        </p>
      </Card>
    </>
  )
}

export function Seo({ maxUploadMb }: { maxUploadMb: number }) {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Page SEO</h1>
          <p>Titles, descriptions and social images per page. Defaults for the whole site are on Brand &amp; theme.</p>
        </div>
      </div>
      <ResourcePage config={{ ...ITEM_CONFIGS['page-seo'], maxUploadMb }} />
      <Card title="How this is applied">
        <p className="muted" style={{ margin: 0 }}>
          The public site writes these values into the document head at runtime: title, description,
          canonical URL and Open Graph tags. Static crawlers that do not run JavaScript will see the
          index.html defaults until the prerender hook is configured.
        </p>
      </Card>
    </>
  )
}
