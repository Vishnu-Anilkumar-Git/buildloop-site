// Tiny API client: JWT in sessionStorage, JSON in and out, typed errors.
// The token is deliberately not kept in localStorage: closing the tab ends the
// session, which limits the damage a leaked token can do.

const TOKEN_KEY = 'buildloop.admin.token'
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''

export class ApiError extends Error {
  status: number
  fields?: Record<string, string[]>

  constructor(message: string, status: number, fields?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem(TOKEN_KEY, token)
  else sessionStorage.removeItem(TOKEN_KEY)
}

export function fieldErrors(error: unknown): Record<string, string[]> {
  return error instanceof ApiError && error.fields ? error.fields : {}
}

function headers(json = true): HeadersInit {
  const token = getToken()
  const result: Record<string, string> = {}
  if (json) result['Content-Type'] = 'application/json'
  if (token) result['Authorization'] = `Bearer ${token}`
  return result
}

async function parse(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { error: text.slice(0, 200) }
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BASE}${path}`, init)
  const body = (await parse(response)) as Record<string, unknown> | null
  if (!response.ok) {
    if (response.status === 401) {
      setToken(null)
      window.dispatchEvent(new Event('admin:unauthorized'))
    }
    const message = typeof body?.error === 'string' ? body.error : `Request failed (${response.status})`
    const fields = (body?.fields as Record<string, string[]> | undefined) ?? undefined
    throw new ApiError(message, response.status, fields)
  }
  return body as T
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<T>(path, { headers: headers(false) })
  },
  post<T>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, { method: 'POST', headers: headers(), body: JSON.stringify(body ?? {}) })
  },
  patch<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, { method: 'PATCH', headers: headers(), body: JSON.stringify(body) })
  },
  del(path: string): Promise<void> {
    return request<void>(path, { method: 'DELETE', headers: headers(false) })
  },
  async upload(file: File): Promise<{ url: string; name: string; size: number }> {
    const form = new FormData()
    form.append('file', file)
    return request('/api/v1/admin/uploads/', { method: 'POST', headers: headers(false), body: form })
  },
}

export async function login(username: string, password: string): Promise<void> {
  const data = await request<{ access: string }>('/api/v1/auth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  setToken(data.access)
}
