import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { DadosContext } from './dados/contexto.ts'
import { dadosSupabase } from './dados/dadosSupabase.ts'
import './index.css'
import Raiz from './Raiz.tsx'

const raiz = document.getElementById('root')
if (!raiz) {
  throw new Error('Elemento #root não encontrado')
}

// HashRouter (endereços com #) funciona no GitHub Pages sem configuração extra.
createRoot(raiz).render(
  <StrictMode>
    <AuthProvider>
      <DadosContext.Provider value={dadosSupabase}>
        <HashRouter>
          <Raiz />
        </HashRouter>
      </DadosContext.Provider>
    </AuthProvider>
  </StrictMode>,
)
