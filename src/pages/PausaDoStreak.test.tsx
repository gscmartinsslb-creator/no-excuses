import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/contexto'
import { DadosContext } from '../dados/contexto'
import { PlanoContext } from '../plano/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'

/* Semana de pausa do streak. Hoje = terça, 2026-12-01 (a semana começa a 2026-11-30). */
const TERCA = new Date('2026-12-01T12:00:00Z')

function abrir(base: BaseFalsa = {}) {
  const dados = dadosFalsos({}, { hoje: '2026-12-01', ...base })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <MemoryRouter initialEntries={['/conquistas']}>
            <App hoje={TERCA} inicio="2026-11-02" />
          </MemoryRouter>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return dados
}

describe('semana de pausa', () => {
  it('pede confirmação, pausa a semana e o streak fica marcado como congelado', async () => {
    const user = userEvent.setup()
    const dados = abrir()
    await user.click(await screen.findByRole('button', { name: 'Pausar esta semana' }))
    expect(screen.getByText(/Só podes voltar a pausar daqui a 8 semanas/)).toBeInTheDocument()
    expect(dados.declararPausa).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Pausar esta semana' }))
    await waitFor(() => expect(dados.declararPausa).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('Esta semana está em pausa')).toBeInTheDocument()
    expect(screen.getByText(/semana de pausa: o streak está congelado/)).toBeInTheDocument()
  })

  it('«Não pausar» desiste sem chamar o servidor', async () => {
    const user = userEvent.setup()
    const dados = abrir()
    await user.click(await screen.findByRole('button', { name: 'Pausar esta semana' }))
    await user.click(screen.getByRole('button', { name: 'Não pausar' }))
    expect(dados.declararPausa).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Pausar esta semana' })).toBeInTheDocument()
  })

  it('cancelar a pausa volta ao normal', async () => {
    const user = userEvent.setup()
    const dados = abrir({ pausas: ['2026-11-30'] })
    expect(await screen.findByText('Esta semana está em pausa')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar a pausa desta semana' }))
    await waitFor(() => expect(dados.cancelarPausa).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: 'Pausar esta semana' })).toBeInTheDocument()
    expect(screen.queryByText('Esta semana está em pausa')).not.toBeInTheDocument()
  })

  it('com uma pausa recente não deixa pausar e diz quando volta a ser possível', async () => {
    abrir({ pausas: ['2026-10-19'] })
    expect(await screen.findByText(/Podes voltar a pausar a partir de segunda-feira, 14 de dezembro/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pausar esta semana' })).not.toBeInTheDocument()
  })

  it('se o servidor recusar, mostra o erro e a semana não fica pausada', async () => {
    const user = userEvent.setup()
    const dados = abrir()
    dados.declararPausa = async () => ({ ok: false, erro: 'Só podes pausar uma semana a cada 8 semanas' })
    await user.click(await screen.findByRole('button', { name: 'Pausar esta semana' }))
    await user.click(screen.getByRole('button', { name: 'Pausar esta semana' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Só podes pausar uma semana a cada 8 semanas')
    expect(screen.queryByText('Esta semana está em pausa')).not.toBeInTheDocument()
  })
})
