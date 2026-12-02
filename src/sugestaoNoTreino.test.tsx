import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/* A sugestão de carga no ecrã Treino (terça-feira, o primeiro exercício vem aberto). */

function plano(chave: string, series: number, repsMin: number, repsMax: number): BaseFalsa['plano'] {
  return {
    diasPorSemana: 2,
    dias: [
      {
        id: 'dia-terca',
        posicao: 1,
        diaSemana: 2,
        nome: 'Empurrar',
        foco: 'Peito',
        exercicios: [{ id: 'pe-1', exercicioKey: chave, series, repsMin, repsMax, descansoSeg: 90 }],
      },
      {
        id: 'dia-quinta',
        posicao: 2,
        diaSemana: 4,
        nome: 'Puxar',
        foco: 'Costas',
        exercicios: [{ id: 'pe-2', exercicioKey: 'remada-barra', series: 3, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
      },
    ],
  }
}

function abrir(base: BaseFalsa, parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, base)
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <MemoryRouter initialEntries={['/treino']}>
          <ComPerfil />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return dados
}

const serie = (numero: number, reps: number, pesoKg: number, data = '2026-11-24') => ({
  data,
  exercicioKey: 'supino-plano',
  numero,
  reps,
  pesoKg,
})

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('sugestão de carga no Treino', () => {
  it('sobe a carga quando na última vez fez o máximo em todas as séries', async () => {
    abrir({ plano: plano('supino-plano', 3, 6, 8), series: [serie(1, 8, 60), serie(2, 8, 60), serie(3, 8, 60)] })
    expect(await screen.findByText(/Hoje tenta 62,5 kg/)).toBeInTheDocument()
    expect(screen.getByText(/Regra simples, não substitui um treinador/)).toBeInTheDocument()
    expect(screen.getByLabelText('Carga em kg, série 1')).toHaveAttribute('placeholder', '62.5')
  })

  it('mantém a carga quando ainda não chegou ao máximo', async () => {
    abrir({ plano: plano('supino-plano', 3, 6, 8), series: [serie(1, 8, 60), serie(2, 7, 60), serie(3, 6, 60)] })
    expect(await screen.findByText(/Mantém 60 kg e tenta chegar às 8 repetições/)).toBeInTheDocument()
    expect(screen.getByLabelText('Carga em kg, série 1')).toHaveAttribute('placeholder', '60')
  })

  it('só olha para a última vez, não para treinos mais antigos', async () => {
    abrir({
      plano: plano('supino-plano', 3, 6, 8),
      series: [
        serie(1, 8, 50, '2026-11-10'),
        serie(2, 8, 50, '2026-11-10'),
        serie(3, 8, 50, '2026-11-10'),
        serie(1, 6, 55, '2026-11-24'),
        serie(2, 6, 55, '2026-11-24'),
        serie(3, 6, 55, '2026-11-24'),
      ],
    })
    expect(await screen.findByText(/Mantém 55 kg/)).toBeInTheDocument()
  })

  it('na primeira vez num exercício não sugere nada', async () => {
    abrir({ plano: plano('supino-plano', 3, 6, 8) })
    await screen.findByLabelText('Carga em kg, série 1')
    expect(screen.queryByText(/Sugestão:/)).not.toBeInTheDocument()
  })

  it('se a sugestão não carregar, o treino funciona na mesma', async () => {
    abrir(
      { plano: plano('supino-plano', 3, 6, 8), series: [serie(1, 8, 60), serie(2, 8, 60), serie(3, 8, 60)] },
      { carregarUltimasSeries: vi.fn<Dados['carregarUltimasSeries']>().mockResolvedValue({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) },
    )
    expect(await screen.findByLabelText('Carga em kg, série 1')).toBeInTheDocument()
    expect(screen.queryByText(/Sugestão:/)).not.toBeInTheDocument()
  })

  it('exercício de peso do corpo (sem carga) não tem sugestão', async () => {
    abrir({
      plano: plano('prancha', 3, 30, 45),
      series: [
        { data: '2026-11-24', exercicioKey: 'prancha', numero: 1, reps: 45, pesoKg: 0 },
        { data: '2026-11-24', exercicioKey: 'prancha', numero: 2, reps: 45, pesoKg: 0 },
        { data: '2026-11-24', exercicioKey: 'prancha', numero: 3, reps: 45, pesoKg: 0 },
      ],
    })
    await screen.findByText(/Segundos/)
    expect(screen.queryByText(/Sugestão:/)).not.toBeInTheDocument()
  })
})

describe('notas no Treino', () => {
  it('mostra a nota da última vez e deixa escrever a de hoje', async () => {
    const dados = abrir({
      plano: plano('supino-plano', 3, 6, 8),
      notas: [{ data: '2026-11-24', exercicioKey: 'supino-plano', texto: 'Banco na 3.ª marca' }],
    })
    expect(await screen.findByText(/Nota de 24\/11: Banco na 3\.ª marca/)).toBeInTheDocument()
    const campo = await screen.findByLabelText('Nota')
    expect(campo).toHaveValue('')
    campo.focus()
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).type(campo, 'Mais leve hoje')
    campo.blur()
    await vi.waitFor(() => expect(dados.guardarNota).toHaveBeenCalledWith('2026-12-01', 'supino-plano', 'Mais leve hoje'))
  })

  it('se as notas não carregarem, o treino funciona na mesma (sem campo de nota)', async () => {
    abrir(
      { plano: plano('supino-plano', 3, 6, 8) },
      { carregarNotasDoDia: vi.fn<Dados['carregarNotasDoDia']>().mockResolvedValue({ ok: false, erro: 'Sem ligação' }) },
    )
    expect(await screen.findByLabelText('Carga em kg, série 1')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nota')).not.toBeInTheDocument()
  })
})
