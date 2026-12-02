import { useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { api } from '../lib/api'

export function Card({
  title,
  description,
  actions,
  children,
}: {
  title?: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="card">
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Button({
  variant,
  small,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger' | 'ghost'; small?: boolean }) {
  const classes = ['btn', variant ?? '', small ? 'small' : ''].filter(Boolean).join(' ')
  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  )
}

export function Pill({ tone, children }: { tone?: string; children: ReactNode }) {
  return <span className={`pill ${tone ?? ''}`.trim()}>{children}</span>
}

export function Banner({ tone, children }: { tone?: 'error' | 'ok' | 'warning'; children: ReactNode }) {
  return <div className={`banner ${tone ?? ''}`.trim()}>{children}</div>
}

type BaseFieldProps = {
  label: string
  hint?: string
  error?: string
  maxLength?: number
}

function Label({ id, label, value, maxLength }: { id: string; label: string; value?: string; maxLength?: number }) {
  return (
    <label htmlFor={id}>
      <span>{label}</span>
      {maxLength !== undefined && (
        <span className={`counter ${(value?.length ?? 0) > maxLength ? 'over' : ''}`}>
          {value?.length ?? 0}/{maxLength}
        </span>
      )}
    </label>
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  maxLength,
  multiline,
  rows,
  type = 'text',
  required,
  readOnly,
}: BaseFieldProps & {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  multiline?: boolean
  rows?: number
  type?: 'text' | 'email' | 'tel' | 'url' | 'password'
  required?: boolean
  readOnly?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <Label id={id} label={label} value={value} maxLength={maxLength} />
      {multiline ? (
        <textarea
          id={id}
          className="textarea"
          value={value}
          rows={rows ?? 3}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : undefined}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={id}
          className="input"
          type={type}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : undefined}
          required={required}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="error">{error}</span>}
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  error,
}: BaseFieldProps & {
  value: string
  onChange: (value: string) => void
  options: { value: string | number; label: string }[]
}) {
  const id = useId()
  return (
    <div className="field">
      <Label id={id} label={label} />
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="error">{error}</span>}
    </div>
  )
}

export function ToggleField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className="checkbox">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

export function ImageField({
  label,
  value,
  onChange,
  maxMb,
  hint,
  error,
}: {
  label: string
  value: string | null
  onChange: (value: string | null) => void
  maxMb: number
  hint?: string
  error?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  async function upload(file: File) {
    setUploading(true)
    setUploadError('')
    try {
      const result = await api.upload(file)
      onChange(result.url)
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="field">
      <Label id={`${label}-image`} label={label} />
      <div className="row">
        {value ? (
          <img
            src={value}
            alt=""
            style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }}
          />
        ) : (
          <span className="hint">No image</span>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void upload(file)
            event.target.value = ''
          }}
        />
        <Button small onClick={() => inputRef.current?.click()} disabled={uploading}>
          {uploading ? 'Uploading…' : value ? 'Replace' : 'Upload'}
        </Button>
        {value && (
          <Button small variant="ghost" onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
      </div>
      <span className="hint">{hint ?? `JPG, PNG, WebP or GIF, up to ${maxMb}MB. SVG is rejected.`}</span>
      {(uploadError || error) && <span className="error">{uploadError || error}</span>}
    </div>
  )
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="empty-note">{children}</p>
}
