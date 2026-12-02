import { useState } from 'react'

import { ResourcePage } from '../components/ResourcePage'
import { Banner, Button, Card, EmptyNote, ImageField, Pill, SelectField, TextField } from '../components/ui'
import { api, fieldErrors } from '../lib/api'
import { useApi } from '../lib/hooks'
import { ITEM_CONFIGS, ITEM_RESOURCE_BY_KIND } from '../lib/resources'
import type { Section, SectionMeta } from '../lib/types'

type Revision = {
  id: number
  created_at: string
  created_by_label: string
  snapshot: Record<string, unknown>
}

function StatusPill({ section }: { section: Section }) {
  const tone = section.status === 'live' ? 'live' : section.status === 'empty' ? 'empty' : 'hidden'
  const label =
    section.status === 'live' ? 'live' : section.status === 'empty' ? 'empty' : 'hidden'
  return <Pill tone={tone}>{label}</Pill>
}

function SectionEditor({
  section,
  meta,
  maxUploadMb,
  onSaved,
  onClose,
}: {
  section: Section
  meta: SectionMeta
  maxUploadMb: number
  onSaved: () => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Section>({ ...section, microcopy: { ...section.microcopy } })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const revisions = useApi<Revision[]>(
    `/api/v1/admin/revisions/?model=homesection&object_id=${section.id}&limit=6`,
  )

  const itemConfig = ITEM_CONFIGS[ITEM_RESOURCE_BY_KIND[section.item_kind] ?? ''] ?? null

  function set<K extends keyof Section>(key: K, value: Section[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function save() {
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      await api.patch(`/api/v1/admin/sections/${section.id}/`, {
        eyebrow: draft.eyebrow,
        heading: draft.heading,
        heading_highlight: draft.heading_highlight,
        subheading: draft.subheading,
        layout_variant: draft.layout_variant,
        background: draft.background,
        cta_label: draft.cta_label,
        cta_url: draft.cta_url,
        image: draft.image,
        image_alt: draft.image_alt,
        microcopy: draft.microcopy,
      })
      onSaved()
      setMessage('Saved.')
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setMessage(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  async function restore(id: number) {
    try {
      await api.post(`/api/v1/admin/revisions/${id}/restore/`)
      onSaved()
      revisions.reload()
      setMessage('Restored that version.')
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not restore.')
    }
  }

  return (
    <div className="editor">
      <div className="editor-head">
        <div>
          <strong>{meta.label}</strong>
          <div className="hint">{meta.description}</div>
        </div>
        <div className="row">
          <StatusPill section={section} />
          <Button small variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {message && <Banner tone={errors && Object.keys(errors).length ? 'error' : 'ok'}>{message}</Banner>}

      <div className="grid two">
        {meta.show_eyebrow && (
          <TextField
            label="Eyebrow"
            value={draft.eyebrow}
            maxLength={60}
            error={errors.eyebrow?.[0]}
            onChange={(value) => set('eyebrow', value)}
          />
        )}
        {meta.show_heading && (
          <TextField
            label="Heading"
            value={draft.heading}
            maxLength={meta.heading_max_length || 120}
            error={errors.heading?.[0]}
            onChange={(value) => set('heading', value)}
          />
        )}
        {meta.key === 'hero' && (
          <TextField
            label="Highlighted word"
            value={draft.heading_highlight}
            maxLength={24}
            hint="Must appear in the heading. It gets the gradient treatment."
            error={errors.heading_highlight?.[0]}
            onChange={(value) => set('heading_highlight', value)}
          />
        )}
        {meta.show_subheading && (
          <TextField
            label="Subheading"
            value={draft.subheading}
            maxLength={300}
            multiline
            error={errors.subheading?.[0]}
            onChange={(value) => set('subheading', value)}
          />
        )}
        <SelectField
          label="Layout"
          value={draft.layout_variant}
          options={meta.layout_variants}
          hint="Only the layouts this block really supports."
          error={errors.layout_variant?.[0]}
          onChange={(value) => set('layout_variant', value)}
        />
        <SelectField
          label="Background"
          value={draft.background}
          options={meta.backgrounds}
          error={errors.background?.[0]}
          onChange={(value) => set('background', value)}
        />
        {meta.show_cta && meta.key !== 'header' && (
          <>
            <TextField
              label={meta.key === 'cta' ? 'Submit button label' : 'Button label'}
              value={draft.cta_label}
              maxLength={40}
              error={errors.cta_label?.[0]}
              onChange={(value) => set('cta_label', value)}
            />
            {meta.key !== 'cta' && (
              <TextField
                label="Button link"
                value={draft.cta_url}
                maxLength={500}
                error={errors.cta_url?.[0]}
                onChange={(value) => set('cta_url', value)}
              />
            )}
          </>
        )}
        <ImageField
          label="Section image (optional)"
          value={draft.image}
          maxMb={maxUploadMb}
          error={errors.image?.[0]}
          onChange={(value) => set('image', value)}
        />
        <TextField
          label="Image alt text"
          value={draft.image_alt}
          maxLength={160}
          hint="Required when an image is set."
          error={errors.image_alt?.[0]}
          onChange={(value) => set('image_alt', value)}
        />
      </div>

      {meta.microcopy.length > 0 && (
        <>
          <div className="divider" />
          <h3 style={{ fontSize: 13, marginBottom: 10 }}>Small strings in this block</h3>
          <div className="grid two">
            {meta.microcopy.map((item) => (
              <TextField
                key={item.key}
                label={item.label}
                value={draft.microcopy[item.key] ?? ''}
                maxLength={item.max_length}
                error={errors[`microcopy.${item.key}`]?.[0]}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    microcopy: { ...current.microcopy, [item.key]: value },
                  }))
                }
              />
            ))}
          </div>
        </>
      )}

      <div className="row" style={{ marginTop: 14 }}>
        <Button variant="primary" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Save section'}
        </Button>
        {Object.keys(errors).length > 0 && <Pill tone="error">Not saved</Pill>}
      </div>

      <div className="divider" />

      {itemConfig ? (
        <ResourcePage
          config={{ ...itemConfig, maxUploadMb }}
          onChanged={() => onSaved()}
        />
      ) : (
        <EmptyNote>This block has no item list.</EmptyNote>
      )}

      <div className="divider" />
      <h3 style={{ fontSize: 13, marginBottom: 8 }}>Previous versions</h3>
      {revisions.data && revisions.data.length === 0 && <EmptyNote>No saved versions yet.</EmptyNote>}
      <div className="stack">
        {revisions.data?.map((revision) => (
          <div key={revision.id} className="row">
            <span className="mono faint">{revision.created_at.replace('T', ' ').slice(0, 19)}</span>
            <span className="faint">{revision.created_by_label}</span>
            <span className="spacer" />
            <Button small onClick={() => void restore(revision.id)}>
              Restore
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function HomePage({
  maxUploadMb,
  siteUrl,
}: {
  maxUploadMb: number
  siteUrl: string
}) {
  const sections = useApi<Section[]>('/api/v1/admin/sections/?chrome=page')
  const schema = useApi<{ sections: SectionMeta[] }>('/api/v1/admin/schema/')
  const [openId, setOpenId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  const metaByKey = new Map((schema.data?.sections ?? []).map((item) => [item.key, item]))
  const list = sections.data ?? []

  async function toggle(section: Section) {
    try {
      await api.patch(`/api/v1/admin/sections/${section.id}/`, { enabled: !section.enabled })
      sections.reload()
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not change that section.')
    }
  }

  async function reorder(from: number, to: number) {
    if (from === to) return
    const next = [...list]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    try {
      await api.post('/api/v1/admin/sections/reorder/', { ids: next.map((section) => section.id) })
      sections.reload()
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not reorder.')
    }
  }

  async function preview() {
    try {
      const result = await api.post<{ preview_url: string }>('/api/v1/admin/preview-token/')
      window.open(result.preview_url, '_blank', 'noopener,noreferrer')
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not create a preview link.')
    }
  }

  const openSection = list.find((section) => section.id === openId) ?? null
  const openMeta = openSection ? metaByKey.get(openSection.key) ?? null : null

  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Home page</h1>
          <p>
            Drag to reorder, switch a block off to hide it, click a block to edit its copy and items. The
            public page renders this exact order.
          </p>
        </div>
        <div className="row">
          <Button onClick={() => void preview()}>Preview</Button>
          <Button variant="primary" onClick={() => window.open(siteUrl, '_blank', 'noopener,noreferrer')}>
            View live
          </Button>
        </div>
      </div>

      {message && <Banner tone="error">{message}</Banner>}
      {sections.error && <Banner tone="error">{sections.error}</Banner>}

      <Card>
        {list.length === 0 && !sections.loading && <EmptyNote>No sections yet. Run seed_company.</EmptyNote>}
        {list.map((section, index) => {
          const meta = metaByKey.get(section.key)
          return (
            <div
              key={section.id}
              className={[
                'section-row',
                section.enabled ? '' : 'disabled',
                dragIndex === index ? 'dragging' : '',
                dropIndex === index && dragIndex !== null && dragIndex !== index ? 'droptarget' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => {
                event.preventDefault()
                setDropIndex(index)
              }}
              onDragEnd={() => {
                if (dragIndex !== null && dropIndex !== null) void reorder(dragIndex, dropIndex)
                setDragIndex(null)
                setDropIndex(null)
              }}
              onDrop={(event) => event.preventDefault()}
            >
              <span className="drag" aria-hidden>
                ⠿
              </span>
              <button
                type="button"
                onClick={() => setOpenId(section.id === openId ? null : section.id)}
                style={{
                  background: 'none',
                  border: 0,
                  color: 'inherit',
                  textAlign: 'left',
                  font: 'inherit',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <strong>{meta?.label ?? section.key}</strong>
                <div className="meta">
                  {section.published_item_count} of {section.item_count} items live
                  {section.heading ? ` · ${section.heading}` : ''}
                </div>
              </button>
              <StatusPill section={section} />
              <label className="checkbox" title="Show this block on the public page">
                <input
                  type="checkbox"
                  checked={section.enabled}
                  onChange={() => void toggle(section)}
                  aria-label={`Show ${meta?.label ?? section.key}`}
                />
              </label>
            </div>
          )
        })}
      </Card>

      {openSection && openMeta && (
        <SectionEditor
          key={openSection.id}
          section={openSection}
          meta={openMeta}
          maxUploadMb={maxUploadMb}
          onSaved={sections.reload}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  )
}
