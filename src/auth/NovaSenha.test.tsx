import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authFalso } from '../test/authFalso'
import { AuthContext, type Auth, type ResultadoAuth } from './contexto'
import { NovaSenha } from './NovaSenha'

function abrir(parcial: Partial<Auth> = {}) {
  const auth = authFalso({ estado: { tipo: 'recuperar-senha' }, ...parcial })
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <NovaSenha />
    </AuthContext.Provider>,
  )
  return { auth, user }
}

describe('NovaSenha', () => {
  it('três toques simultâneos em "Guardar" só enviam um pedido', async () => {
    let terminar: (r: ResultadoAuth) => void = () => {}
    const definirNovaSenha = vi.fn<Auth['definirNovaSenha']>(
      () =>
        new Promise<ResultadoAuth>((resolve) => {
          terminar = resolve
        }),
    )
    const { user } = abrir({ definirNovaSenha })
    await user.type(screen.getByLabelText('Nova palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Repete a palavra-passe'), 'segredo123')
    const botao = screen.getByRole('button', { name: 'Guardar palavra-passe' })
    await act(async () => {
      botao.click()
      botao.click()
      botao.click()
    })
    expect(definirNovaSenha).toHaveBeenCalledTimes(1)
    await act(async () => terminar({ ok: true }))
  })

  it('guarda a nova palavra-passe quando as duas coincidem', async () => {
    const { auth, user } = abrir()
    await user.type(screen.getByLabelText('Nova palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Repete a palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))
    expect(auth.definirNovaSenha).toHaveBeenCalledWith('segredo123')
  })

  it('recusa palavras-passe diferentes ou curtas', async () => {
    const { auth, user } = abrir()
    await user.type(screen.getByLabelText('Nova palavra-passe'), 'curta')
    await user.type(screen.getByLabelText('Repete a palavra-passe'), 'outra')
    await user.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))
    expect(auth.definirNovaSenha).not.toHaveBeenCalled()
    expect(screen.getByText('A palavra-passe precisa de pelo menos 8 caracteres.')).toBeInTheDocument()
    expect(screen.getByText('As palavras-passe não coincidem.')).toBeInTheDocument()
  })

  it('mostra o erro devolvido pelo servidor', async () => {
    const { user } = abrir({
      definirNovaSenha: async () => ({ ok: false, erro: 'A nova palavra-passe tem de ser diferente da anterior.' }),
    })
    await user.type(screen.getByLabelText('Nova palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Repete a palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('diferente da anterior')
  })
})
