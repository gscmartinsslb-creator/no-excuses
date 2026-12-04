import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/contexto'
import { DadosContext } from '../dados/contexto'
import { PlanoContext } from '../plano/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'

const TERCA = new Date('2026-12-01T12:00:00Z')

function abrir(caminho: string) {
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dadosFalsos({}, {})}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <MemoryRouter initialEntries={[caminho]}>
            <App hoje={TERCA} inicio="2026-11-30" />
          </MemoryRouter>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
}

const SECCOES = ['Aspeto', 'Lembretes', 'Semana de pausa', 'Instalar a app', 'Privacidade e dados', 'Conta']

describe('Definições', () => {
  it('mostra as definições que saíram de Conquistas', async () => {
    abrir('/definicoes')
    await screen.findByRole('heading', { name: 'Definições', level: 1 })
    for (const nome of SECCOES) {
      expect(await screen.findByRole('heading', { name: nome })).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Terminar sessão' })).toBeInTheDocument()
  })

  it('o botão do cabeçalho abre as definições', async () => {
    abrir('/')
    await userEvent.click(await screen.findByRole('link', { name: 'Definições' }))
    expect(await screen.findByRole('heading', { name: 'Definições', level: 1 })).toBeInTheDocument()
  })

  it('«Voltar» leva ao ecrã de onde se veio (aqui, Conquistas), não sempre a Conquistas', async () => {
    abrir('/conquistas')
    await userEvent.click(await screen.findByRole('link', { name: 'Definições' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('heading', { name: 'Conquistas', level: 1 })).toBeInTheDocument()
  })

  it('«Voltar» a partir de Hoje não leva a Conquistas', async () => {
    abrir('/')
    await userEvent.click(await screen.findByRole('link', { name: 'Definições' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Definições', level: 1 })).not.toBeInTheDocument())
    expect(screen.queryByRole('heading', { name: 'Conquistas', level: 1 })).not.toBeInTheDocument()
  })

  it('aberto diretamente (sem ecrã anterior), «Voltar» vai ao início', async () => {
    abrir('/definicoes')
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Definições', level: 1 })).not.toBeInTheDocument())
  })
})

describe('Conquistas sem definições', () => {
  it('Conquistas já não mostra as definições', async () => {
    abrir('/conquistas')
    await screen.findByRole('heading', { name: 'Conquistas', level: 1 })
    expect(screen.getByRole('heading', { name: 'Medalhas' })).toBeInTheDocument()
    for (const nome of SECCOES) {
      expect(screen.queryByRole('heading', { name: nome })).not.toBeInTheDocument()
    }
  })
})
