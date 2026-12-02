import { useState } from 'react'

import { api, fieldErrors } from './api'
import { useApi } from './hooks'
import type { Settings } from './types'

// Loads the singleton, keeps a local draft and saves only the fields the
// screen owns, so two screens can be edited without fighting each other.
export function useSettingsDraft() {
  const loaded = useApi<Settings>('/api/v1/admin/settings/')
  const [draft, setDraft] = useState<Settings | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const current = draft ?? loaded.data

  function patch(next: Partial<Settings>) {
    if (!current) return
    setDraft({ ...current, ...next } as Settings)
  }

  async function save(fields: (keyof Settings)[]) {
    if (!current) return
    setSaving(true)
    setErrors({})
    setMessage('')
    const payload: Record<string, unknown> = {}
    for (const field of fields) {
      const value = current[field]
      payload[String(field)] = field === 'announcement_starts_at' || field === 'announcement_ends_at'
        ? value || null
        : value
    }
    try {
      const updated = await api.patch<Settings>('/api/v1/admin/settings/', payload)
      setDraft(updated)
      setMessage('Saved.')
      loaded.reload()
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setMessage(caught instanceof Error ? caught.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  return { current, errors, message, saving, patch, save, loadError: loaded.error }
}
