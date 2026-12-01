import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { useProgresso } from './contexto'
import { ProgressoProvider } from './ProgressoProvider'

/* O provider também carrega o histórico de cargas (para os recordes) sem pôr a app em risco. */

function Sonda() {
  const p = useProgresso()
  return (
    <div>
      <p data-testid="recordes">{p.resumo.recordes === null ? 'desconhecidos' : String(p.resumo.recordes.length)}</p>
      <p data-testid="cargas">{p.cargas === null ? 'null' : String(p.cargas.length)}</p>
      <p data-testid="treinos">{p.resumo.totalTreinos}</p>
      <button onClick={() => void p.registarSerie('Empurrar', { exercicioKey: 'supino-plano', numero: 1, reps: 5, pesoKg: 70 })}>
        serie
      </button>
      <button onClick={() => void p.marcarHoje('Empurrar')}>marcar</button>
    </div>
  )
}

function abrir(parcial: Partial<Dados> = {}, base: BaseFalsa = {}) {
  const dados = dadosFalsos(parcial, base)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <ProgressoProvider hoje="2026-12-01" meta={2} inicio="2026-11-30">
          <Sonda />
        </ProgressoProvider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user }
}

const supino = (data: string, pesoKg: number) => ({ exercicioKey: 'supino-plano', data, pesoKg, reps: 8 })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('histórico de cargas no ProgressoProvider', () => {
  it('carrega as cargas e calcula os recordes', async () => {
    abrir({}, { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60)] })
    expect(await screen.findByTestId('recordes')).toHaveTextContent('1')
    expect(screen.getByTestId('cargas')).toHaveTextContent('2')
  })

  it('se as cargas falharem, a app abre na mesma e os recordes ficam desconhecidos (não zero)', async () => {
    abrir({ carregarHistoricoDeCargas: async () => ({ ok: false, erro: 'Sem ligação à internet.' }) })
    expect(await screen.findByTestId('recordes')).toHaveTextContent('desconhecidos')
    expect(screen.getByTestId('cargas')).toHaveTextContent('null')
    expect(screen.getByTestId('treinos')).toHaveTextContent('0')
  })

  it('se os treinos falharem mostra o erro, mesmo que as cargas tenham chegado', async () => {
    abrir({ carregarTreinos: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
  })

  it('depois de guardar uma série volta a ler as cargas e o recorde aparece', async () => {
    const { user, dados } = abrir({}, { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60)] })
    expect(await screen.findByTestId('recordes')).toHaveTextContent('1')

    await user.click(screen.getByRole('button', { name: 'serie' })) // 70 kg hoje: bate o recorde
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(screen.getByTestId('recordes')).toHaveTextContent('2')
    expect(dados.carregarHistoricoDeCargas).toHaveBeenCalledTimes(2)
  })

  it('se a releitura das cargas falhar, mantém as que já tinha (não perde os recordes)', async () => {
    const carregarHistoricoDeCargas = vi
      .fn<Dados['carregarHistoricoDeCargas']>()
      .mockResolvedValueOnce({ ok: true, valor: [supino('2026-11-17', 55), supino('2026-11-24', 60)] })
      .mockResolvedValue({ ok: false, erro: 'Sem ligação à internet.' })
    const { user } = abrir({ carregarHistoricoDeCargas })
    expect(await screen.findByTestId('recordes')).toHaveTextContent('1')

    await user.click(screen.getByRole('button', { name: 'serie' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(carregarHistoricoDeCargas).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('recordes')).toHaveTextContent('1')
    expect(screen.getByTestId('cargas')).toHaveTextContent('2')
  })

  it('marcar o treino sem registar séries não mexe nas cargas', async () => {
    const { user } = abrir({}, { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60)] })
    await screen.findByTestId('recordes')
    await user.click(screen.getByRole('button', { name: 'marcar' }))
    expect(screen.getByTestId('recordes')).toHaveTextContent('1')
    expect(screen.getByTestId('cargas')).toHaveTextContent('2')
  })
})
