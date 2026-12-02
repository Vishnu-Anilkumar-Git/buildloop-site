// Serves dist/client as the app, proxying /api and /media to Django. Used only
// for the production Lighthouse/audit pass, not part of the app.
import { existsSync } from 'node:fs'

const root = `${import.meta.dir}/../dist/client`
const api = 'http://127.0.0.1:8000'

Bun.serve({
  hostname: '127.0.0.1',
  port: 5180,
  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
      return fetch(api + url.pathname + url.search, {
        method: request.method,
        headers: request.headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      })
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname
    const file = Bun.file(root + path)
    if (existsSync(root + path) && (await file.exists())) return new Response(file)
    return new Response(Bun.file(root + '/index.html'))
  },
})
console.log('serving dist/client on http://127.0.0.1:5180')
