import { useCallback, useEffect, useState } from 'react'

import { api } from './api'

export function useApi<T>(path: string | null): {
  data: T | null
  error: string
  loading: boolean
  reload: () => void
} {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(path))
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((value) => value + 1), [])

  useEffect(() => {
    if (!path) return
    let alive = true
    setLoading(true)
    setError('')
    api
      .get<T>(path)
      .then((result) => {
        if (alive) setData(result)
      })
      .catch((caught: unknown) => {
        if (alive) setError(caught instanceof Error ? caught.message : 'Could not load data.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [path, nonce])

  return { data, error, loading, reload }
}
