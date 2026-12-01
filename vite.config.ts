import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// base './' faz o site funcionar em qualquer endereço (ex.: GitHub Pages em /no-excuses/).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
