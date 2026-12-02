import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/*
 * Testes de integração do ecrã «Adicionar da biblioteca» e de remover exercícios do treino
 * (qualquer exercício, não só os próprios), com o ComPerfil verdadeiro e uma base de dados falsa com memória.
 */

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
        ],
      },
      {
        id: 'dia-quinta',
        posicao: 2,
        diaSemana: 4,
        nome: 'Puxar',
        foco: 'Costas',
        exercicios: [{ id: 'pe-3', exercicioKey: 'remada-barra', series: 3, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
      },
    ],
  },
}

function abrir(o: { parcial?: Partial<Dados>; base?: BaseFalsa } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, o.base ?? base)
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

const botaoBiblioteca = () => screen.findByRole('button', { name: 'Adicionar da biblioteca' })

beforeEach(() => {
  // Terça-feira: o treino mostrado é o de terça.
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('adicionar da biblioteca', () => {
  it('mostra o botão ao lado de «Adicionar exercício meu»', async () => {
    abrir()
    expect(await botaoBiblioteca()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar exercício meu' })).toBeInTheDocument()
  })

  it('abre a lista, diz onde o exercício vai ficar e cancela', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    expect(screen.getByRole('heading', { name: 'Adicionar da biblioteca' })).toBeInTheDocument()
    expect(screen.getByText(/Fica no fim do treino de Terça-feira/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('heading', { name: 'Adicionar da biblioteca' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar da biblioteca' })).toBeInTheDocument()
  })

  it('esconde os exercícios que já estão neste dia', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    const lista = screen.getByRole('list', { name: 'Exercícios da biblioteca' })
    expect(within(lista).queryByRole('button', { name: /Supino plano com barra/ })).not.toBeInTheDocument()
    expect(within(lista).getByRole('button', { name: /Crucifixo com halteres/ })).toBeInTheDocument()
  })

  it('pesquisa sem ligar a acentos nem a maiúsculas', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    await user.type(screen.getByLabelText('Pesquisar exercício'), 'GEMEOS')
    const lista = screen.getByRole('list', { name: 'Exercícios da biblioteca' })
    expect(within(lista).getByRole('button', { name: /Gémeos sentado/ })).toBeInTheDocument()
    expect(within(lista).queryByRole('button', { name: /Crucifixo/ })).not.toBeInTheDocument()
  })

  it('filtra por grupo muscular e diz quando não há nada', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    await user.selectOptions(screen.getByLabelText('Grupo muscular'), 'biceps')
    const lista = screen.getByRole('list', { name: 'Exercícios da biblioteca' })
    expect(within(lista).getByRole('button', { name: /Rosca scott/ })).toBeInTheDocument()
    expect(within(lista).queryByRole('button', { name: /Crucifixo/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Pesquisar exercício'), 'zzzz')
    expect(screen.getByText(/Nenhum exercício encontrado/)).toBeInTheDocument()
  })

  it('ao escolher, mostra o nome, o boneco e valores por omissão de um exercício composto', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Supino com pega fechada/ }))
    expect(screen.getByRole('heading', { name: 'Supino com pega fechada' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Supino com pega fechada/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Séries')).toHaveValue('3')
    expect(screen.getByLabelText('Mínimo de repetições')).toHaveValue('8')
    expect(screen.getByLabelText('Máximo de repetições')).toHaveValue('10')
    expect(screen.getByLabelText('Descanso entre séries (segundos)')).toHaveValue('90')
  })

  it('um exercício de isolamento começa com 10 a 15 repetições e 60 s', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    expect(screen.getByLabelText('Mínimo de repetições')).toHaveValue('10')
    expect(screen.getByLabelText('Máximo de repetições')).toHaveValue('15')
    expect(screen.getByLabelText('Descanso entre séries (segundos)')).toHaveValue('60')
  })

  it('«Escolher outro» volta à lista', async () => {
    const { user } = abrir()
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    await user.click(screen.getByRole('button', { name: 'Escolher outro' }))
    expect(screen.getByRole('heading', { name: 'Adicionar da biblioteca' })).toBeInTheDocument()
  })

  it('junta ao treino, fecha o ecrã e o exercício aparece com os valores escolhidos', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    const series = screen.getByLabelText('Séries')
    await user.clear(series)
    await user.type(series, '4')
    await user.click(screen.getByRole('button', { name: 'Juntar ao treino' }))

    expect(await screen.findByRole('button', { name: /Rosca scott/ })).toBeInTheDocument()
    expect(dados.adicionarExercicioDaBiblioteca).toHaveBeenCalledWith('dia-terca', 'rosca-scott', {
      series: 4,
      repsMin: 10,
      repsMax: 15,
      descansoSeg: 60,
    })
    expect(screen.queryByRole('heading', { name: 'Adicionar da biblioteca' })).not.toBeInTheDocument()
  })

  it('valores inválidos mostram o erro e não guardam', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    const series = screen.getByLabelText('Séries')
    await user.clear(series)
    await user.type(series, '0')
    await user.click(screen.getByRole('button', { name: 'Juntar ao treino' }))
    expect(screen.getByText('As séries têm de ser um número inteiro entre 1 e 10.')).toBeInTheDocument()
    expect(dados.adicionarExercicioDaBiblioteca).not.toHaveBeenCalled()
  })

  it('se falhar, mostra o erro e fica no ecrã', async () => {
    const adicionarExercicioDaBiblioteca = vi
      .fn<Dados['adicionarExercicioDaBiblioteca']>()
      .mockResolvedValue({ ok: false, erro: 'Este dia já tem o máximo de 12 exercícios' })
    const { user } = abrir({ parcial: { adicionarExercicioDaBiblioteca } })
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    await user.click(screen.getByRole('button', { name: 'Juntar ao treino' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('máximo de 12 exercícios')
    expect(screen.getByRole('button', { name: 'Juntar ao treino' })).toBeEnabled()
  })

  it('toques duplos juntam o exercício uma só vez', async () => {
    let resolver: (v: { ok: true; valor: null }) => void = () => {}
    const adicionarExercicioDaBiblioteca = vi.fn<Dados['adicionarExercicioDaBiblioteca']>(
      () => new Promise((resolve) => (resolver = resolve)),
    )
    const { user } = abrir({ parcial: { adicionarExercicioDaBiblioteca } })
    await user.click(await botaoBiblioteca())
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    const juntar = screen.getByRole('button', { name: 'Juntar ao treino' })
    await user.click(juntar)
    await user.click(juntar)
    expect(adicionarExercicioDaBiblioteca).toHaveBeenCalledTimes(1)
    resolver({ ok: true, valor: null })
  })

  it('num dia de descanso, junta ao próximo treino que está a ser mostrado', async () => {
    vi.setSystemTime(new Date('2026-12-02T12:00:00Z')) // quarta: o treino mostrado é o de quinta
    const { user, dados } = abrir()
    expect(await screen.findByRole('heading', { level: 1, name: 'Próximo treino: Quinta-feira' })).toBeInTheDocument()
    await user.click(await botaoBiblioteca())
    expect(screen.getByText(/Fica no fim do treino de Quinta-feira/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Rosca scott/ }))
    await user.click(screen.getByRole('button', { name: 'Juntar ao treino' }))
    await screen.findByRole('button', { name: /Rosca scott/ })
    expect(dados.adicionarExercicioDaBiblioteca).toHaveBeenCalledWith('dia-quinta', 'rosca-scott', expect.anything())
  })
})

describe('remover um exercício da biblioteca do treino', () => {
  async function abrirOSupino() {
    const r = abrir()
    await screen.findByRole('button', { name: /Supino plano com barra/ }) // já vem aberto (é o primeiro)
    return r
  }

  it('pede confirmação e diz que o histórico fica', async () => {
    const { user, dados } = await abrirOSupino()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    expect(screen.getByText(/Tirar «Supino plano com barra» do teu plano\? O que já registaste continua guardado/)).toBeInTheDocument()
    expect(dados.removerExercicioDoPlano).not.toHaveBeenCalled()
  })

  it('confirmar remove-o do treino e os outros ficam', async () => {
    const { user, dados } = await abrirOSupino()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /Supino plano com barra/ })).not.toBeInTheDocument())
    expect(dados.removerExercicioDoPlano).toHaveBeenCalledWith('pe-1')
    expect(screen.getByRole('button', { name: /Press militar/ })).toBeInTheDocument()
  })

  it('o único exercício do dia não se pode tirar: explica porquê e não chama o servidor', async () => {
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z')) // quinta: o dia só tem a remada com barra
    const { user, dados } = abrir()
    await screen.findByRole('button', { name: /Remada com barra/ }) // já vem aberto
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('único exercício do dia')
    expect(dados.removerExercicioDoPlano).not.toHaveBeenCalled()
  })

  it('depois de remover, o exercício volta a poder ser escolhido na biblioteca', async () => {
    const { user } = await abrirOSupino()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /Supino plano com barra/ })).not.toBeInTheDocument())
    await user.click(await botaoBiblioteca())
    expect(
      within(screen.getByRole('list', { name: 'Exercícios da biblioteca' })).getByRole('button', { name: /Supino plano com barra/ }),
    ).toBeInTheDocument()
  })
})
