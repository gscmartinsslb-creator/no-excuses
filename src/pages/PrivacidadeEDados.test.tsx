import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos } from '../test/dadosFalsos'
import { PrivacidadeEDados } from './PrivacidadeEDados'

function abrir(parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial)
  const auth = authFalso({ estado: { tipo: 'autenticado', nome: 'Ana', email: 'ana@exemplo.pt' } })
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <DadosContext.Provider value={dados}>
        <PrivacidadeEDados />
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, auth, user }
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:teste')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.restoreAllMocks())

describe('Privacidade e dados', () => {
  it('mostra a política de privacidade', () => {
    abrir()
    expect(screen.getByText('Política de privacidade')).toBeInTheDocument()
    expect(screen.getByText('Quem trata os teus dados')).toBeInTheDocument()
  })

  it('descarrega os dados num ficheiro', async () => {
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { dados, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Descarregar os meus dados' }))
    await waitFor(() => expect(clique).toHaveBeenCalledTimes(1))
    expect(dados.exportarDados).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('descarregados')
  })

  it('descarrega os treinos em CSV (com BOM e ponto e vírgula)', async () => {
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const exportacao = JSON.stringify({
      treinos: [{ id: 'w1', workout_date: '2026-12-01', plan_day: 'Empurrar' }],
      series: [{ workout_id: 'w1', exercise_key: 'supino-plano', set_number: 1, reps: 8, weight_kg: 62.5 }],
    })
    const { user } = abrir({ exportarDados: async () => ({ ok: true, valor: exportacao }) })
    await user.click(screen.getByRole('button', { name: 'Descarregar os meus treinos (CSV)' }))
    await waitFor(() => expect(clique).toHaveBeenCalledTimes(1))
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]?.[0] as Blob
    expect(blob.type).toContain('text/csv')
    expect(await blob.text()).toContain('2026-12-01;Empurrar;Supino plano com barra;1;62,5;8')
    expect(screen.getByRole('status')).toHaveTextContent('descarregados')
  })

  it('mostra o erro se a exportação falhar', async () => {
    const { user } = abrir({ exportarDados: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) })
    await user.click(screen.getByRole('button', { name: 'Descarregar os meus dados' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
  })

  it('dados do corpo: pede confirmação e só depois apaga', async () => {
    const { dados, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Apagar dados do corpo' }))
    expect(dados.apagarDadosDoCorpo).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Sim, apagar dados do corpo' }))
    await waitFor(() => expect(dados.apagarDadosDoCorpo).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('status')).toHaveTextContent('Apagámos')
  })

  it('dados do corpo: cancelar não apaga nada', async () => {
    const { dados, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Apagar dados do corpo' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(dados.apagarDadosDoCorpo).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Apagar dados do corpo' })).toBeInTheDocument()
  })

  it('conta: o botão só liga depois de escrever APAGAR', async () => {
    const { dados, auth, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Apagar a minha conta' }))
    const confirmar = screen.getByRole('button', { name: 'Apagar a minha conta' })
    expect(confirmar).toBeDisabled()
    await user.type(screen.getByLabelText(/escreve APAGAR/), 'apagar')
    expect(confirmar).toBeEnabled()
    expect(dados.apagarConta).not.toHaveBeenCalled()
    await user.click(confirmar)
    await waitFor(() => expect(dados.apagarConta).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(auth.sair).toHaveBeenCalledTimes(1))
  })

  it('conta: se falhar, mostra o erro e não termina a sessão', async () => {
    const { auth, user } = abrir({ apagarConta: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) })
    await user.click(screen.getByRole('button', { name: 'Apagar a minha conta' }))
    await user.type(screen.getByLabelText(/escreve APAGAR/), 'APAGAR')
    await user.click(screen.getByRole('button', { name: 'Apagar a minha conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(auth.sair).not.toHaveBeenCalled()
  })

  it('toques repetidos em apagar só enviam um pedido', async () => {
    let terminar: () => void = () => {}
    const apagarConta = vi.fn<Dados['apagarConta']>(() => new Promise((resolver) => { terminar = () => resolver({ ok: true, valor: null }) }))
    const { user } = abrir({ apagarConta })
    await user.click(screen.getByRole('button', { name: 'Apagar a minha conta' }))
    await user.type(screen.getByLabelText(/escreve APAGAR/), 'APAGAR')
    const botao = screen.getByRole('button', { name: 'Apagar a minha conta' })
    await user.click(botao)
    await user.click(botao)
    await waitFor(() => expect(apagarConta).toHaveBeenCalledTimes(1))
    terminar()
  })
})
