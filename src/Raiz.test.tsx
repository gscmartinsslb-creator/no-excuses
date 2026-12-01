import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type EstadoAuth } from './auth/contexto'
import Raiz from './Raiz'
import { authFalso } from './test/authFalso'

function abrir(estado: EstadoAuth) {
  render(
    <AuthContext.Provider value={authFalso({ estado })}>
      <MemoryRouter>
        <Raiz />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Raiz (o porteiro)', () => {
  it('mostra "A carregar" enquanto não sabe se há sessão', () => {
    abrir({ tipo: 'a-carregar' })
    expect(screen.getByRole('status')).toHaveTextContent('A carregar')
  })

  it('sem sessão, mostra só o ecrã de entrada e nenhuma parte da app', () => {
    abrir({ tipo: 'sem-sessao' })
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fui ao ginásio' })).not.toBeInTheDocument()
  })

  it('a recuperar a palavra-passe, mostra o ecrã da nova palavra-passe', () => {
    abrir({ tipo: 'recuperar-senha' })
    expect(screen.getByRole('heading', { level: 1, name: 'Nova palavra-passe' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
  })

  it('com sessão, mostra a app', () => {
    abrir({ tipo: 'autenticado', nome: 'Ana', email: 'ana@exemplo.pt' })
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Entra na tua conta' })).not.toBeInTheDocument()
  })
})
