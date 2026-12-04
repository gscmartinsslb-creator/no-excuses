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

/**
 * Política de segurança de conteúdo (CSP): o browser só deixa a app falar com os sítios da lista.
 * Se um dia alguém injetar código no site, não consegue enviar dados para fora.
 * O GitHub Pages não deixa pôr cabeçalhos, por isso vai numa etiqueta <meta> (só na versão publicada).
 * Ao acrescentar um serviço externo, tem de entrar aqui (e na política de privacidade).
 */
function politicaDeSeguranca(): Plugin {
  return {
    name: 'politica-de-seguranca',
    apply: 'build',
    transformIndexHtml(html) {
      const supabase = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(readFileSync('src/lib/supabase.ts', 'utf8'))?.[0]
      if (!supabase) throw new Error('endereço do Supabase não encontrado em src/lib/supabase.ts')
      const regras = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'", // a app usa estilos em linha (barras de progresso, gráficos)
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        `connect-src 'self' ${supabase} https://search.openfoodfacts.org https://world.openfoodfacts.org https://api.pwnedpasswords.com`,
        "frame-src 'none'",
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ]
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${regras.join('; ')}" />`)
    },
  }
}

// base './' faz o site funcionar em qualquer endereço (ex.: GitHub Pages em /no-excuses/).
export default defineConfig({
  base: './',
  plugins: [react(), versaoDoServiceWorker(), politicaDeSeguranca()],
  // A data da publicação vai junto com as sugestões (ajuda a perceber de que versão vem um erro).
  define: { __DATA_DA_VERSAO__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})