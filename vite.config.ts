import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vitest/config'

/** Dá ao service worker (dist/sw.js) uma versão única por build: cada publicação instala um novo e limpa a cache antiga. */
function versaoDoServiceWorker(): Plugin {
  return {
    name: 'versao-do-service-worker',
    apply: 'build',
    closeBundle() {
      const ficheiro = 'dist/sw.js'
      const texto = readFileSync(ficheiro, 'utf8')
      const marcador = "'__VERSAO__'"
      if (!texto.includes(marcador)) throw new Error('sw.js sem o marcador da versão')
      writeFileSync(ficheiro, texto.replace(marcador, `'${Date.now().toString(36)}'`))
    },
  }
}

// base './' faz o site funcionar em qualquer endereço (ex.: GitHub Pages em /no-excuses/).
export default defineConfig({
  base: './',
  plugins: [react(), versaoDoServiceWorker()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})