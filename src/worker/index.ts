import { Hono, type Context } from 'hono'

// The Worker serves the built site and proxies the content API. Django is the
// only place content is stored; this Worker holds no copy and no secrets.
//
// Set API_ORIGIN to wherever the Django service runs. In development that is
// http://127.0.0.1:8000. If it is unset, the API routes answer with a clear
// 503 rather than silently serving stale or empty content.
type Env = {
  ASSETS: Fetcher
  API_ORIGIN?: string
}

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true }))

const PASSTHROUGH_PREFIXES = ['/api/v1/', '/media/']

async function proxy(c: Context<{ Bindings: Env }>) {
  const origin = c.env.API_ORIGIN
  if (!origin) {
    return c.json({ error: 'The content service is not configured (API_ORIGIN is unset).' }, 503)
  }

  const incoming = new URL(c.req.raw.url)
  const target = new URL(incoming.pathname + incoming.search, origin)
  const headers = new Headers(c.req.raw.headers)
  headers.set('host', target.host)
  // The Worker has already terminated TLS for the browser; let Django decide
  // on its own scheme instead of trusting a forwarded one.
  headers.delete('x-forwarded-proto')

  const hasBody = !['GET', 'HEAD'].includes(c.req.method)
  try {
    const response = await fetch(target.toString(), {
      method: c.req.method,
      headers,
      body: hasBody ? c.req.raw.body : undefined,
      redirect: 'manual',
    })
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  } catch {
    return c.json({ error: 'The content service is unreachable.' }, 502)
  }
}

for (const prefix of PASSTHROUGH_PREFIXES) {
  app.all(`${prefix}*`, (c) => proxy(c))
}

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
