import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Em desenvolvimento, /api é redirecionado para a API local (porta 3333).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3333' } },
  preview: { proxy: { '/api': 'http://localhost:3333' } },
})
