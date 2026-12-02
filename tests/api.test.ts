import { afterEach, expect, test } from 'bun:test'
import app from '../src/worker/index'

// The Worker holds no content: it serves built assets and proxies the content
// API. These tests cover the proxy contract, including the two failure modes
// that would otherwise show up as a blank page.

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

const assets = { fetch: async () => new Response('asset', { status: 200 }) } as unknown as Fetcher

function env(overrides: Record<string, unknown> = {}) {
  return { ASSETS: assets, ...overrides } as never
}

test('health check answers without touching the content service', async () => {
  const response = await app.request('https://example.test/api/health', {}, env())
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true })
})

test('unknown API routes return JSON, never the SPA fallback', async () => {
  const response = await app.request('https://example.test/api/missing', {}, env())
  expect(response.status).toBe(404)
  expect((await response.json()).error).toBeString()
})

test('API routes answer 503 when no content service is configured', async () => {
  const response = await app.request('https://example.test/api/v1/site/', {}, env({ API_ORIGIN: undefined }))
  expect(response.status).toBe(503)
  expect((await response.json()).error).toContain('API_ORIGIN')
})

test('the preview token and query string survive the proxy', async () => {
  const seen: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    seen.push(String(input))
    return new Response(JSON.stringify({ preview: true, sections: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
    })
  }) as typeof fetch

  const response = await app.request(
    'https://example.test/api/v1/site/?preview=signed-token',
    {},
    env({ API_ORIGIN: 'http://127.0.0.1:8000' }),
  )

  expect(seen[0]).toBe('http://127.0.0.1:8000/api/v1/site/?preview=signed-token')
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(await response.json()).toEqual({ preview: true, sections: [] })
})

test('public form posts keep their method and body', async () => {
  let method = ''
  let body = ''
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    method = init?.method ?? ''
    body = (await new Response(init?.body ?? null).text()) || ''
    return new Response(JSON.stringify({ ok: true }), { status: 201 })
  }) as typeof fetch

  const response = await app.request(
    'https://example.test/api/v1/leads/',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com' }),
    },
    env({ API_ORIGIN: 'http://127.0.0.1:8000' }),
  )

  expect(method).toBe('POST')
  expect(body).toContain('ada@example.com')
  expect(response.status).toBe(201)
})

test('media requests are proxied too', async () => {
  const seen: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    seen.push(String(input))
    return new Response('image-bytes', { status: 200 })
  }) as typeof fetch

  const response = await app.request(
    'https://example.test/media/uploads/logo.png',
    {},
    env({ API_ORIGIN: 'http://127.0.0.1:8000' }),
  )
  expect(seen[0]).toBe('http://127.0.0.1:8000/media/uploads/logo.png')
  expect(response.status).toBe(200)
})

test('an unreachable content service becomes a JSON 502', async () => {
  globalThis.fetch = (async () => {
    throw new Error('connection refused')
  }) as typeof fetch

  const response = await app.request(
    'https://example.test/api/v1/site/',
    {},
    env({ API_ORIGIN: 'http://127.0.0.1:8000' }),
  )
  expect(response.status).toBe(502)
  expect((await response.json()).error).toBeString()
})

test('non-API paths fall through to the built assets', async () => {
  const response = await app.request('https://example.test/pricing', {}, env())
  expect(await response.text()).toBe('asset')
})
