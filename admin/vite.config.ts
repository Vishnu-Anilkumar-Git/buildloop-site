import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The admin talks to Django through this proxy in development so the browser
// sees a same-origin API and no CORS preflight is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
      '/media': { target: 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
})
