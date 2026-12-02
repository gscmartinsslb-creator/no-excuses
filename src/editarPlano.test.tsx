import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/* Editar o plano no ecrã Treino: mudar valores, trocar por outro exercício e mudar a ordem. */

const base: BaseFalsa = {
  plano: {
    diasPorSemana: 2,
    dias: [
      {
        id: 'dia-terca',
        posicao: 1,
        diaSemana: 2,
        nome: 'Empurrar',
        foco: 'Peito',
        exercicios: [
          { id: 'pe-1', exercicioKey: 'supino-plano', series: 3, repsMin: 6, repsMax: 8, descansoSeg: 90 },
          { id: 'pe-2', exercicioKey: 'press-militar', series: 3, repsMin: 8, repsMax: 10, descansoSeg: 90 },
          { id: 'pe-3', exercicioKey: 'elevacoes-laterais', series: 3, repsMin: 12, repsMax: 15, descansoSeg: 60 },
        ],
      },
      {
        id: 'dia-quinta',
        posicao: 2,
        diaSemana: 4,
        nome: 'Puxar',
        foco: 'Costas',
        exercicios: [{ id: 'pe-4', exercicioKey: 'remada-barra', series: 3, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
      },
    ],
  },
}

function abrir(parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, base)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <MemoryRouter initialEntries={['/treino']}>
          <ComPerfil />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user }
}

/** Os nomes dos exercícios do treino, pela ordem em que aparecem. */
const nomes = () => screen.getAllByRole('button', { expanded: undefined }).filter((b) => b.classList.contains('exercise-head')).map((b) => b.querySelector('.exercise-name')?.textContent)

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') }) // terça
})
afterEach(() => {
  vi.useRealTimers()
})

describe('mudar séries, repetições e descanso', () => {
  it('abre o formulário com os valores atuais e guarda os novos', async () => {
    const { user, dados } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Mudar séries e descanso' }))
    expect(screen.getByLabelText('Séries')).toHaveValue('3')
    expect(screen.getByLabelText('Mínimo de repetições')).toHaveValue('6')
    expect(screen.getByLabelText('Máximo de repetições')).toHaveValue('8')
    expect(screen.getByLabelText('Descanso entre séries (segundos)')).toHaveValue('90')

    const series = screen.getByLabelText('Séries')
    await user.clear(series)
    await user.type(series, '5')
    await user.click(screen.getByRole('button', { name: 'Guardar mudanças' }))

    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar mudanças' })).not.toBeInTheDocument())
    expect(dados.atualizarExercicioDoPlano).toHaveBeenCalledWith('pe-1', {
      series: 5,
      repsMin: 6,
      repsMax: 8,
      descansoSeg: 90,
    })
    // O cartão passa a mostrar 5 séries.
    expect(screen.getByRole('button', { name: /Supino plano com barra5 × 6-8/ })).toBeInTheDocument()
  })

  it('valores inválidos mostram o erro e não guardam', async () => {
    const { user, dados } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Mudar séries e descanso' }))
    const min = screen.getByLabelText('Mínimo de repetições')
    await user.clear(min)
    await user.type(min, '20')
    await user.click(screen.getByRole('button', { name: 'Guardar mudanças' }))
    expect(screen.getByText('O máximo tem de ser igual ou maior do que o mínimo.')).toBeInTheDocument()
    expect(dados.atualizarExercicioDoPlano).not.toHaveBeenCalled()
  })

  it('cancelar não muda nada', async () => {
    const { user, dados } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Mudar séries e descanso' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'Mudar séries e descanso' })).toBeInTheDocument()
    expect(dados.atualizarExercicioDoPlano).not.toHaveBeenCalled()
  })

  it('se o servidor falhar, mostra o erro e deixa tentar outra vez', async () => {
    const atualizarExercicioDoPlano = vi
      .fn<Dados['atualizarExercicioDoPlano']>()
      .mockResolvedValue({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    const { user } = abrir({ atualizarExercicioDoPlano })
    await user.click(await screen.findByRole('button', { name: 'Mudar séries e descanso' }))
    await user.click(screen.getByRole('button', { name: 'Guardar mudanças' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.getByRole('button', { name: 'Guardar mudanças' })).toBeEnabled()
  })
})

describe('trocar por outro exercício', () => {
  it('mostra a biblioteca já no mesmo grupo, troca e o exercício novo fica no mesmo lugar', async () => {
    const { user, dados } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Trocar por outro' }))
    expect(screen.getByRole('heading', { name: 'Trocar exercício' })).toBeInTheDocument()
    expect(screen.getByText(/lugar de «Supino plano com barra»/)).toBeInTheDocument()
    expect(screen.getByLabelText('Grupo muscular')).toHaveValue('peito')

    const lista = screen.getByRole('list', { name: 'Exercícios da biblioteca' })
    // O que já está no dia (e o que sai) não aparece; outros de peito sim.
    expect(within(lista).queryByRole('button', { name: /Supino plano com barra/ })).not.toBeInTheDocument()
    await user.click(within(lista).getByRole('button', { name: /Crucifixo com halteres/ }))
    await user.click(screen.getByRole('button', { name: 'Trocar' }))

    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: 'Trocar exercício' })).not.toBeInTheDocument())
    expect(dados.trocarExercicioDoPlano).toHaveBeenCalledWith('pe-1', 'crucifixo-halteres', {
      series: 3,
      repsMin: 10,
      repsMax: 15,
      descansoSeg: 60,
    })
    expect(screen.queryByRole('button', { name: /Supino plano com barra/ })).not.toBeInTheDocument()
    expect(nomes()[0]).toBe('Crucifixo com halteres')
  })

  it('cancelar volta ao treino sem trocar nada', async () => {
    const { user, dados } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Trocar por outro' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: /Supino plano com barra/ })).toBeInTheDocument()
    expect(dados.trocarExercicioDoPlano).not.toHaveBeenCalled()
  })
})

describe('mudar a ordem', () => {
  it('«Descer» passa o exercício para baixo e «Subir» volta a pô-lo em cima', async () => {
    const { user, dados } = abrir()
    await screen.findByRole('button', { name: 'Descer' })
    expect(nomes()).toEqual(['Supino plano com barra', 'Press militar com halteres', 'Elevações laterais'])

    await user.click(screen.getByRole('button', { name: 'Descer' }))
    await vi.waitFor(() => expect(nomes()[0]).toBe('Press militar com halteres'))
    expect(dados.reordenarExerciciosDoDia).toHaveBeenCalledWith('dia-terca', ['pe-2', 'pe-1', 'pe-3'])
    expect(nomes()).toEqual(['Press militar com halteres', 'Supino plano com barra', 'Elevações laterais'])
  })

  it('o primeiro não pode subir e o último não pode descer', async () => {
    const { user } = abrir()
    expect(await screen.findByRole('button', { name: 'Subir' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Elevações laterais/ }))
    expect(screen.getByRole('button', { name: 'Descer' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Subir' })).toBeEnabled()
  })

  it('se falhar, mostra o erro e a ordem não muda', async () => {
    const reordenarExerciciosDoDia = vi
      .fn<Dados['reordenarExerciciosDoDia']>()
      .mockResolvedValue({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    const { user } = abrir({ reordenarExerciciosDoDia })
    await user.click(await screen.findByRole('button', { name: 'Descer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(nomes()[0]).toBe('Supino plano com barra')
  })
})
