import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.tsx'
import './index.css'

const raiz = document.getElementById('root')
if (!raiz) {
  throw new Error('Elemento #root não encontrado')
}

// HashRouter (endereços com #) funciona no GitHub Pages sem configuração extra.
createRoot(raiz).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
