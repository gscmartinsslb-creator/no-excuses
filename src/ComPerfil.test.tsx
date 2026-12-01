import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'
import { responderQuestionario } from './test/questionario'

function abrir(parcial: Partial<Dados> = {}, base: BaseFalsa = {}) {
  const dados = dadosFalsos(parcial, base)
  const auth = authFalso()
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <DadosContext.Provider value={dados}>
        <MemoryRouter>
          <ComPerfil />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, auth, user }
}

describe('ComPerfil', () => {
  it('mostra "a carregar" enquanto fala com a base de dados', () => {
    abrir({ carregarPerfil: () => new Promise(() => {}) })
    expect(screen.getByRole('status')).toHaveTextContent('A carregar a tua conta')
  })

  it('com o questionário feito, abre a app com o plano da pessoa', async () => {
    abrir()
    expect(await screen.findByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Qual é o teu objetivo?' })).not.toBeInTheDocument()
  })

  it('sem o questionário feito, mostra-o e nem chega a pedir o plano', async () => {
    const { dados } = abrir({
      carregarPerfil: async () => ({ ok: true, valor: { nome: 'Ana', onboardingConcluido: false, inicio: '2026-11-30' } }),
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeInTheDocument()
    expect(dados.carregarPlanoAtivo).not.toHaveBeenCalled()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
  })

  it('se o questionário está concluído mas falta o plano, refaz-se o questionário', async () => {
    abrir({ carregarPlanoAtivo: async () => ({ ok: true, valor: null }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeInTheDocument()
  })

  it('depois de concluir o questionário, vai ler o plano guardado (com identificadores) e entra na app', async () => {
    const { user, dados } = abrir({}, { onboardingConcluido: false })
    await screen.findByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })
    await responderQuestionario(user)
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))

    expect(await screen.findByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
    expect(dados.guardarOnboarding).toHaveBeenCalledTimes(1)
    // O plano mostrado é o que está na base de dados (não o que foi gerado no telemóvel).
    expect(dados.carregarPlanoAtivo).toHaveBeenCalled()
  })

  it('se o perfil falhar a carregar, mostra o erro e permite tentar de novo', async () => {
    const carregarPerfil = vi
      .fn<Dados['carregarPerfil']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: { nome: 'Ana', onboardingConcluido: true, inicio: '2026-11-30' } })
    const { user } = abrir({ carregarPerfil })

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(await screen.findByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
    expect(carregarPerfil).toHaveBeenCalledTimes(2)
  })

  it('se o plano falhar a carregar, mostra o erro (e não a app vazia)', async () => {
    abrir({ carregarPlanoAtivo: async () => ({ ok: false, erro: 'Algo correu mal. Tenta outra vez dentro de instantes.' }) })
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo correu mal.')
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
  })

  it('no ecrã de erro dá para terminar a sessão', async () => {
    const { user, auth } = abrir({ carregarPerfil: async () => ({ ok: false, erro: 'x' }) })
    await user.click(await screen.findByRole('button', { name: 'Terminar sessão' }))
    expect(auth.sair).toHaveBeenCalledTimes(1)
  })
})
