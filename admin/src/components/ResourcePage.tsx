import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { api, fieldErrors } from '../lib/api'
import { useApi } from '../lib/hooks'
import type { Row } from '../lib/types'
import { Banner, Button, Card, EmptyNote, ImageField, Pill, SelectField, TextField, ToggleField } from './ui'

export type FieldDef = {
  name: string
  label: string
  type?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'decimal'
    | 'toggle'
    | 'select'
    | 'image'
    | 'link'
    | 'reference'
    | 'email'
    | 'tel'
  maxLength?: number
  required?: boolean
  hint?: string
  rows?: number
  options?: { value: string | number; label: string }[]
  reference?: { resource: string; labelKey: string }
}

export type ColumnDef = {
  name: string
  label: string
  render?: (row: Row) => ReactNode
}

export type ChildConfig = {
  resource: string
  title: string
  singular: string
  parentField: string
  fields: FieldDef[]
  columns: ColumnDef[]
}

export type ResourceConfig = {
  resource: string
  title: string
  singular: string
  description?: string
  fields: FieldDef[]
  columns: ColumnDef[]
  orderable?: boolean
  readOnly?: boolean
  query?: string
  defaults?: Row
  child?: ChildConfig
  canCreate?: boolean
  maxUploadMb?: number
}

export const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value))

function blankDraft(config: ResourceConfig): Row {
  const draft: Row = { ...config.defaults }
  for (const field of config.fields) {
    if (draft[field.name] !== undefined) continue
    if (field.type === 'toggle') draft[field.name] = false
    else if (field.type === 'number') draft[field.name] = 0
    else if (field.type === 'reference') draft[field.name] = ''
    else draft[field.name] = ''
  }
  if (config.orderable) draft.order = 0
  return draft
}

export function ResourcePage({ config, onChanged }: { config: ResourceConfig; onChanged?: () => void }) {
  const base = `/api/v1/admin/${config.resource}/`
  const { data, error, reload } = useApi<Row[]>(`${base}${config.query ?? ''}`)
  const { data: sectionsMeta } = useApi<{ sections: { key: string }[] }>(
    config.resource === 'sections' ? '/api/v1/admin/schema/' : null,
  )
  const rows = useMemo(() => data ?? [], [data])

  const [draft, setDraft] = useState<Row | null>(null)
  const [draftId, setDraftId] = useState<number | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [references, setReferences] = useState<Record<string, { value: string | number; label: string }[]>>({})
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  const referenceFields = config.fields.filter((field) => field.reference)

  useEffect(() => {
    let alive = true
    async function load() {
      const entries = await Promise.all(
        referenceFields.map(async (field) => {
          const reference = field.reference!
          try {
            const list = await api.get<Row[]>(`/api/v1/admin/${reference.resource}/`)
            return [
              field.name,
              list.map((row) => ({ value: Number(row.id), label: text(row[reference.labelKey]) })),
            ] as const
          } catch {
            return [field.name, []] as const
          }
        }),
      )
      if (alive) setReferences(Object.fromEntries(entries))
    }
    if (referenceFields.length) void load()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.resource])

  function startAdd() {
    setDraft(blankDraft(config))
    setDraftId(null)
    setErrors({})
    setMessage('')
  }

  function startEdit(row: Row) {
    setDraft({ ...row })
    setDraftId(Number(row.id))
    setErrors({})
    setMessage('')
  }

  async function save() {
    if (!draft) return
    setSaving(true)
    setMessage('')
    setErrors({})
    const payload: Row = { ...draft }
    delete payload.id
    for (const field of config.fields) {
      if (field.type === 'number') payload[field.name] = Number(payload[field.name] ?? 0)
      if (field.type === 'reference') payload[field.name] = Number(payload[field.name]) || null
    }
    try {
      if (draftId === null) await api.post(base, payload)
      else await api.patch(`${base}${draftId}/`, payload)
      setDraft(null)
      setDraftId(null)
      reload()
      onChanged?.()
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setMessage(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete "${text(row[config.columns[0]?.name])}"? This cannot be undone.`)) return
    try {
      await api.del(`${base}${text(row.id)}/`)
      reload()
      onChanged?.()
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not delete.')
    }
  }

  async function commitOrder(next: Row[]) {
    try {
      await api.post(`${base}reorder/`, { ids: next.map((row) => Number(row.id)) })
      reload()
      onChanged?.()
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not reorder.')
    }
  }

  function move(from: number, to: number) {
    if (from === to) return
    const next = [...rows]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    void commitOrder(next)
  }

  function renderCell(row: Row, column: ColumnDef): ReactNode {
    if (column.render) return column.render(row)
    const value = row[column.name]
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (column.name === 'image' || column.name === 'photo' || column.name === 'avatar' || column.name === 'cover') {
      return value ? <span className="faint mono">{text(value).split('/').pop()}</span> : <span className="faint">—</span>
    }
    const asText = text(value)
    return asText.length > 70 ? `${asText.slice(0, 70)}…` : asText || <span className="faint">—</span>
  }

  return (
    <Card
      title={config.title}
      description={config.description}
      actions={
        !config.readOnly && config.canCreate !== false ? (
          <Button variant="primary" small onClick={startAdd}>
            Add {config.singular.toLowerCase()}
          </Button>
        ) : null
      }
    >
      {message && <Banner tone="error">{message}</Banner>}
      {error && <Banner tone="error">{error}</Banner>}

      {rows.length === 0 ? (
        <EmptyNote>Nothing here yet. {!config.readOnly && `Add the first ${config.singular.toLowerCase()}.`}</EmptyNote>
      ) : (
        <table className="table">
          <thead>
            <tr>
              {config.orderable && <th style={{ width: 26 }} aria-label="Reorder" />}
              {config.columns.map((column) => (
                <th key={column.name}>{column.label}</th>
              ))}
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={text(row.id)}
                draggable={Boolean(config.orderable) && !config.readOnly}
                className={[
                  dragIndex === index ? 'dragging' : '',
                  dropIndex === index && dragIndex !== null && dragIndex !== index ? 'droptarget' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => {
                  if (dragIndex === null) return
                  event.preventDefault()
                  setDropIndex(index)
                }}
                onDragEnd={() => {
                  if (dragIndex !== null && dropIndex !== null) move(dragIndex, dropIndex)
                  setDragIndex(null)
                  setDropIndex(null)
                }}
                onDrop={(event) => event.preventDefault()}
              >
                {config.orderable && (
                  <td className="drag" aria-hidden>
                    ⠿
                  </td>
                )}
                {config.columns.map((column) => (
                  <td key={column.name}>{renderCell(row, column)}</td>
                ))}
                <td>
                  <div className="row-actions">
                    {!config.readOnly && (
                      <>
                        <Button small onClick={() => startEdit(row)}>
                          Edit
                        </Button>
                        <Button small variant="danger" onClick={() => void remove(row)}>
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {config.resource === 'sections' && sectionsMeta && (
        <p className="hint" style={{ marginTop: 10 }}>
          {sectionsMeta.sections.length} block keys defined. Edit them on the Home page screen.
        </p>
      )}

      {draft && (
        <div className="editor">
          <div className="editor-head">
            <div>
              <strong>
                {draftId === null ? `New ${config.singular.toLowerCase()}` : `Edit ${config.singular.toLowerCase()}`}
              </strong>
              <div className="hint">Plain text only. Links accept https, mailto, tel and wa.me.</div>
            </div>
            <Button small variant="ghost" onClick={() => setDraft(null)}>
              Close
            </Button>
          </div>

          <div className="grid two">
            {config.fields.map((field) => {
              const value = draft[field.name]
              const fieldError = errors[field.name]?.[0]
              if (field.type === 'toggle') {
                return (
                  <ToggleField
                    key={field.name}
                    label={field.label}
                    checked={Boolean(value)}
                    onChange={(checked) => setDraft({ ...draft, [field.name]: checked })}
                    hint={field.hint}
                  />
                )
              }
              if (field.type === 'select') {
                return (
                  <SelectField
                    key={field.name}
                    label={field.label}
                    value={text(value)}
                    options={field.options ?? []}
                    error={fieldError}
                    hint={field.hint}
                    onChange={(next) => setDraft({ ...draft, [field.name]: next })}
                  />
                )
              }
              if (field.type === 'reference') {
                return (
                  <SelectField
                    key={field.name}
                    label={field.label}
                    value={text(value)}
                    options={[{ value: '', label: '— none —' }, ...(references[field.name] ?? [])]}
                    error={fieldError}
                    hint={field.hint}
                    onChange={(next) => setDraft({ ...draft, [field.name]: next })}
                  />
                )
              }
              if (field.type === 'image') {
                return (
                  <ImageField
                    key={field.name}
                    label={field.label}
                    value={value ? text(value) : null}
                    maxMb={config.maxUploadMb ?? 2}
                    error={fieldError}
                    onChange={(next) => setDraft({ ...draft, [field.name]: next })}
                  />
                )
              }
              return (
                <TextField
                  key={field.name}
                  label={field.label}
                  value={text(value)}
                  maxLength={field.maxLength}
                  multiline={field.type === 'textarea'}
                  rows={field.rows}
                  type={field.type === 'email' ? 'email' : field.type === 'tel' ? 'tel' : 'text'}
                  hint={field.hint}
                  error={fieldError}
                  onChange={(next) => setDraft({ ...draft, [field.name]: next })}
                />
              )
            })}
          </div>

          {(errors.detail || errors.error) && (
            <p className="error" style={{ marginTop: 10 }}>
              {(errors.detail ?? errors.error)?.[0]}
            </p>
          )}

          <div className="row" style={{ marginTop: 14 }}>
            <Button variant="primary" onClick={() => void save()} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            {Object.keys(errors).length > 0 && <Pill tone="error">Not saved</Pill>}
          </div>

          {config.child && draftId !== null && (
            <>
              <div className="divider" />
              <ResourcePage
                config={{
                  resource: config.child.resource,
                  title: config.child.title,
                  singular: config.child.singular,
                  description: `Rows for this ${config.singular.toLowerCase()}.`,
                  fields: config.child.fields,
                  columns: config.child.columns,
                  orderable: true,
                  query: `?${config.child.parentField}=${draftId}`,
                  defaults: { [config.child.parentField]: draftId },
                  maxUploadMb: config.maxUploadMb ?? 2,
                }}
                onChanged={() => {
                  reload()
                  onChanged?.()
                }}
              />
            </>
          )}
        </div>
      )}
    </Card>
  )
}
