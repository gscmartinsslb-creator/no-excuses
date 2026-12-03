import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { DadosComCache } from './dados/DadosComCache.tsx'
import { dadosSupabase } from './dados/dadosSupabase.ts'
import './index.css'
import { iniciarCapturaDeInstalacao } from './lib/instalar.ts'
import { registarServiceWorker } from './lib/serviceWorker.ts'
import { iniciarTema } from './lib/tema.ts'
import Raiz from './Raiz.tsx'

const raiz = document.getElementById('root')
if (!raiz) {
  throw new Error('Elemento #root não encontrado')
}

iniciarTema()
registarServiceWorker()
iniciarCapturaDeInstalacao()

// HashRouter (endereços com #) funciona no GitHub Pages sem configuração extra.
createRoot(raiz).render(
  <StrictMode>
    <AuthProvider>
      <DadosComCache base={dadosSupabase}>
        <HashRouter>
          <Raiz />
        </HashRouter>
      </DadosComCache>
    </AuthProvider>
  </StrictMode>,
)
