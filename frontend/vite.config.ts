import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // lets imports use "@/components/..." instead of long "../../" paths
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    // in development, send /api requests to the backend, so the browser
    // sees one origin and no CORS setup is needed
    proxy: { '/api': 'http://localhost:3000' },
  },
})
