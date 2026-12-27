import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') } },
  // 5500 es el puerto local que la API ya autoriza en producción.
  server: { host: '127.0.0.1', port: 5500 },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
