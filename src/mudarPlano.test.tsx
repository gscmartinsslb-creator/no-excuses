import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos } from './test/dadosFalsos'

/* Mudar o meu plano (Definições): volta ao questionário já preenchido, com Cancelar. */

function abrir(parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, {
    respostas: { objetivo: 'forca', nivel: 'intermedio', diasPorSemana: 2, equipamento: 'ginasio', duracaoMin: 60, corpo: null },
  })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <MemoryRouter initialEntries={['/definicoes']}>
          <ComPerfil />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user }
}

async function abrirQuestionario(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Mudar o meu plano' }))
  expect(screen.getByText(/Os exercícios que criaste e as mudanças que fizeste ao plano ficam no plano antigo/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Continuar' }))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('mudar o meu plano', () => {
  it('mostra o plano atual e pede confirmação antes de abrir o questionário', async () => {
    const { user, dados } = abrir()
    expect(await screen.findByText(/2 treinos por semana/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mudar o meu plano' }))
    await user.click(screen.getByRole('button', { name: 'Não mudar' }))
    expect(screen.getByRole('heading', { name: 'Definições', level: 1 })).toBeInTheDocument()
    expect(dados.carregarRespostas).not.toHaveBeenCalled()
  })

  it('o questionário abre com as respostas atuais', async () => {
    const { user } = abrir()
    await abrirQuestionario(user)
    expect(await screen.findByRole('radio', { name: /Ganhar força/ })).toBeChecked()
  })

  it('«Cancelar» volta à app com o plano antigo, sem gravar nada', async () => {
    const { user, dados } = abrir()
    await abrirQuestionario(user)
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('heading', { name: 'Definições', level: 1 })).toBeInTheDocument()
    expect(dados.guardarOnboarding).not.toHaveBeenCalled()
  })

  it('confirmar grava o plano novo uma vez e a app passa a mostrá-lo', async () => {
    const { user, dados } = abrir()
    await abrirQuestionario(user)
    for (let i = 0; i < 6; i++) await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar e começar' }))
    expect(dados.guardarOnboarding).toHaveBeenCalledTimes(1)
    expect(vi.mocked(dados.guardarOnboarding).mock.calls[0]![0].objetivo).toBe('forca')
    expect(await screen.findByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
  })

  it('se as respostas não carregarem, explica e não abre o questionário', async () => {
    const { user } = abrir({ carregarRespostas: async () => ({ ok: false, erro: 'Sem ligação.' }) })
    await abrirQuestionario(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação.')
    expect(screen.getByRole('heading', { name: 'Definições', level: 1 })).toBeInTheDocument()
  })
})

describe('quando conta a meta nova', () => {
  it('a meio da semana: a partir da próxima segunda-feira', async () => {
    const { user } = abrir() // terça 1/12
    await user.click(await screen.findByRole('button', { name: 'Mudar o meu plano' }))
    expect(screen.getByText(/A meta nova conta a partir da próxima segunda-feira/)).toBeInTheDocument()
  })

  it('à segunda-feira: já conta esta semana', async () => {
    vi.setSystemTime(new Date('2026-12-07T12:00:00Z')) // segunda
    const { user } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Mudar o meu plano' }))
    expect(screen.getByText(/Hoje é segunda-feira: a meta nova já conta esta semana/)).toBeInTheDocument()
    expect(screen.queryByText(/a partir da próxima segunda-feira/)).not.toBeInTheDocument()
  })
})
