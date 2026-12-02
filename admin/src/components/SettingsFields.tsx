import type { Settings } from '../lib/types'
import { ImageField, SelectField, TextField, ToggleField } from './ui'

export type SettingDef = {
  name: keyof Settings
  label: string
  type?: 'text' | 'textarea' | 'toggle' | 'select' | 'image' | 'email' | 'tel' | 'date'
  maxLength?: number
  hint?: string
  rows?: number
  options?: { value: string; label: string }[]
  placeholder?: string
}

function asText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

export function SettingsFields({
  defs,
  draft,
  errors,
  onChange,
  maxUploadMb,
}: {
  defs: SettingDef[]
  draft: Settings
  errors: Record<string, string[]>
  onChange: (patch: Partial<Settings>) => void
  maxUploadMb: number
}) {
  return (
    <div className="grid two">
      {defs.map((def) => {
        const value = draft[def.name]
        const error = errors[def.name]?.[0]
        if (def.type === 'toggle') {
          return (
            <ToggleField
              key={def.name}
              label={def.label}
              checked={Boolean(value)}
              hint={def.hint}
              onChange={(checked) => onChange({ [def.name]: checked } as Partial<Settings>)}
            />
          )
        }
        if (def.type === 'select') {
          return (
            <SelectField
              key={def.name}
              label={def.label}
              value={asText(value)}
              options={def.options ?? []}
              hint={def.hint}
              error={error}
              onChange={(next) => onChange({ [def.name]: next } as Partial<Settings>)}
            />
          )
        }
        if (def.type === 'image') {
          return (
            <ImageField
              key={def.name}
              label={def.label}
              value={value ? asText(value) : null}
              maxMb={maxUploadMb}
              error={error}
              onChange={(next) => onChange({ [def.name]: next } as Partial<Settings>)}
            />
          )
        }
        return (
          <TextField
            key={def.name}
            label={def.label}
            value={asText(value)}
            maxLength={def.maxLength}
            multiline={def.type === 'textarea'}
            rows={def.rows}
            type={def.type === 'email' ? 'email' : def.type === 'tel' ? 'tel' : 'text'}
            placeholder={def.placeholder}
            hint={def.hint}
            error={error}
            onChange={(next) => onChange({ [def.name]: next } as Partial<Settings>)}
          />
        )
      })}
    </div>
  )
}
