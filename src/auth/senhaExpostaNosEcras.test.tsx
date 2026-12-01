import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authFalso } from '../test/authFalso'
import { AuthContext } from './contexto'
import { EcraAuth } from './EcraAuth'
import { NovaSenha } from './NovaSenha'
import { verificarSenha } from './verificarSenha'

describe('palavra-passe exposta em fugas de dados', () => {
  it('criar conta: recusa e não envia o registo', async () => {
    vi.mocked(verificarSenha).mockResolvedValueOnce(true)
    const auth = authFalso({ estado: { tipo: 'sem-sessao' } })
    const user = userEvent.setup()
    render(
      <AuthContext.Provider value={auth}>
        <EcraAuth />
      </AuthContext.Provider>,
    )
    await user.click(screen.getByRole('button', { name: 'Criar conta', pressed: false }))
    await user.type(screen.getByLabelText('Nome'), 'Ana')
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'password123')
    await user.type(screen.getByLabelText('Código de convite'), 'abc12345')
    await user.click(screen.getByRole('button', { name: 'Criar a minha conta' }))
    expect(await screen.findByText(/já apareceu em fugas de dados/)).toBeInTheDocument()
    expect(auth.registar).not.toHaveBeenCalled()
  })

  it('nova palavra-passe: recusa e não a guarda', async () => {
    vi.mocked(verificarSenha).mockResolvedValueOnce(true)
    const auth = authFalso({ estado: { tipo: 'recuperar-senha' } })
    const user = userEvent.setup()
    render(
      <AuthContext.Provider value={auth}>
        <NovaSenha />
      </AuthContext.Provider>,
    )
    await user.type(screen.getByLabelText('Nova palavra-passe'), 'password123')
    await user.type(screen.getByLabelText('Repete a palavra-passe'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))
    expect(await screen.findByText(/já apareceu em fugas de dados/)).toBeInTheDocument()
    expect(auth.definirNovaSenha).not.toHaveBeenCalled()
  })
})
