import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Build always emits the Worker bundle (dist/saas_landing/index.js) that
// deploy.json points at.
//
// `vite dev` runs the plain client with a proxy to the Django content service,
// which is all the UI needs and never depends on the network. `npm run
// dev:worker` opts into workerd so the Worker's own proxy is exercised too.
export default defineConfig(({ command }) => {
  // GitHub Pages serves a project site from /<repo>/, so the Pages workflow
  // sets PAGES_BASE_NAME to the repository name. That build also skips the
  // Worker: Pages only serves files, so the Worker's proxy could never run.
  const repoName = process.env.PAGES_BASE_NAME?.replace(/^\/+|\/+$/g, '')
  const pagesBase = repoName ? `/${repoName}/` : undefined
  const withWorker = !pagesBase && (command === 'build' || process.env.WITH_WORKER === '1')
  return {
    base: pagesBase || '/',
    plugins: [react(), tailwindcss(), ...(withWorker ? [cloudflare()] : [])],
    server: {
      port: 5173,
      strictPort: false,
      proxy: {
        '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
        '/media': { target: 'http://127.0.0.1:8000', changeOrigin: false },
      },
    },
  }
})
