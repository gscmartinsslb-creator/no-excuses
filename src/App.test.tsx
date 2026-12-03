import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { AuthContext } from './auth/contexto'
import { DadosContext, type Dados } from './dados/contexto'
import { PlanoContext } from './plano/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'
import { PLANO_DE_TESTE } from './test/planoDeTeste'

const TERCA = new Date('2026-12-01T12:00:00Z')
const QUARTA = new Date('2026-12-02T12:00:00Z')
const QUINTA = new Date('2026-12-03T12:00:00Z')
const DOMINGO = new Date('2026-12-06T12:00:00Z')

let authAtual = authFalso()

type Opcoes = { hoje?: Date; inicio?: string; base?: BaseFalsa; dados?: Partial<Dados> }

function abrir(rota: string, o: Opcoes = {}) {
  authAtual = authFalso()
  const dados = dadosFalsos(o.dados ?? {}, o.base ?? {})
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={authAtual}>
      <DadosContext.Provider value={dados}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <MemoryRouter initialEntries={[rota]}>
            <App hoje={o.hoje ?? TERCA} inicio={o.inicio ?? '2026-11-30'} />
          </MemoryRouter>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { user, dados }
}

const navegacao = () => screen.findByRole('navigation', { name: 'Navegação principal' })
const treino = (data: string, exercicios = 0, series = 0) => ({ data, planoDia: null, exercicios, series })

describe('carregamento', () => {
  it('mostra "a carregar" enquanto lê os treinos e só depois a app', async () => {
    let terminar: () => void = () => {}
    abrir('/', {
      dados: {
        carregarTreinos: () =>
          new Promise((resolve) => {
            terminar = () => resolve({ ok: true, valor: [] })
          }),
      },
    })
    expect(screen.getByRole('status')).toHaveTextContent('A carregar os teus treinos')
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
    await act(async () => terminar())
    expect(await navegacao()).toBeInTheDocument()
  })

  it('se falhar, mostra o erro (nunca números inventados) e deixa tentar de novo', async () => {
    const carregarTreinos = vi
      .fn<Dados['carregarTreinos']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: [] })
    const { user } = abrir('/', { dados: { carregarTreinos } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.queryByRole('button', { name: 'Fui ao ginásio' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(await navegacao()).toBeInTheDocument()
    expect(carregarTreinos).toHaveBeenCalledTimes(2)
  })

  it('no ecrã de erro dá para terminar a sessão', async () => {
    const { user } = abrir('/', { dados: { carregarTreinos: async () => ({ ok: false, erro: 'x' }) } })
    await user.click(await screen.findByRole('button', { name: 'Terminar sessão' }))
    expect(authAtual.sair).toHaveBeenCalledTimes(1)
  })
})

describe('navegação', () => {
  it('mostra as 6 abas e muda de ecrã', async () => {
    const { user } = abrir('/')
    const nav = await navegacao()
    expect(within(nav).getAllByRole('link')).toHaveLength(6)
    expect(screen.getByRole('heading', { level: 1, name: 'Terça-feira' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Treino' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Treino de hoje' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Comida' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Comida' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Bem-estar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Bem-estar' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Motivação' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Motivação' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Conquistas' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Conquistas' })).toBeInTheDocument()
  })

  it('marca a aba ativa para leitores de ecrã', async () => {
    const { user } = abrir('/')
    const nav = await navegacao()
    expect(within(nav).getByRole('link', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(nav).getByRole('link', { name: 'Treino' }))
    expect(within(nav).getByRole('link', { name: 'Treino' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current')
  })

  it('endereços desconhecidos voltam ao ecrã Hoje', async () => {
    abrir('/nao-existe')
    expect(await screen.findByRole('heading', { level: 1, name: 'Terça-feira' })).toBeInTheDocument()
  })
})

describe('ecrã Hoje: os números vêm dos treinos reais', () => {
  it('uma conta nova começa a zero, com a semana de arranque a tempo', async () => {
    abrir('/')
    await navegacao()
    expect(screen.getByText('Peito, ombros e tríceps')).toBeInTheDocument()
    expect(screen.getByText('Supino plano com barra')).toBeInTheDocument()
    expect(screen.getAllByText(/0 treinos seguidos/)).toHaveLength(1) // só no cabeçalho (o chip de Hoje foi retirado: era repetido)
    expect(screen.getByText('Nível 1')).toBeInTheDocument()
    expect(screen.getByText('0/100 XP')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('0 de 2 treinos')).toBeInTheDocument()
    expect(screen.getByText('Faltam 2 treinos esta semana.')).toBeInTheDocument()
  })

  it('o botão marca o treino de hoje e atualiza streak, meta e XP', async () => {
    const { user, dados } = abrir('/')
    await navegacao()
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))

    expect(await screen.findByText('Treino registado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fui ao ginásio' })).not.toBeInTheDocument()
    expect(screen.getAllByText(/1 treino seguido/)).toHaveLength(1)
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByText('50/100 XP')).toBeInTheDocument()
    expect(screen.getByText('Falta 1 treino esta semana.')).toBeInTheDocument()
    // Foi mesmo guardado, com a data de Lisboa e o nome do treino do plano.
    expect(dados.marcarTreino).toHaveBeenCalledWith('2026-12-01', 'Empurrar')
  })

  it('o que se marca fica: ao reabrir a app o treino continua registado', async () => {
    const primeira = abrir('/')
    await navegacao()
    await primeira.user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    await screen.findByText('Treino registado')

    // "Reabrir": nova app, mas com a mesma base de dados.
    const base = await primeira.dados.carregarTreinos()
    expect(base.ok && base.valor.some((t) => t.data === '2026-12-01')).toBe(true)
  })

  it('"Desfazer" repõe o botão e tira o treino da conta', async () => {
    const { user, dados } = abrir('/')
    await navegacao()
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    await user.click(await screen.findByRole('button', { name: 'Desfazer' }))

    expect(await screen.findByRole('button', { name: 'Fui ao ginásio' })).toBeInTheDocument()
    expect(screen.getAllByText(/0 treinos seguidos/)).toHaveLength(1)
    expect(dados.desfazerTreino).toHaveBeenCalledWith('2026-12-01')
  })

  it('toques repetidos no botão só marcam uma vez', async () => {
    const { dados } = abrir('/')
    await navegacao()
    const botao = screen.getByRole('button', { name: 'Fui ao ginásio' })
    await act(async () => {
      botao.click()
      botao.click()
      botao.click()
    })
    expect(dados.marcarTreino).toHaveBeenCalledTimes(1)
  })

  it('se o servidor recusar, mostra o erro e deixa tentar outra vez', async () => {
    const marcarTreino = vi
      .fn<Dados['marcarTreino']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: null })
    const { user } = abrir('/', { dados: { marcarTreino } })
    await navegacao()
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    // Nada ficou marcado por engano: o botão voltou e os números continuam a zero.
    expect(await screen.findByRole('button', { name: 'Fui ao ginásio' })).toBeEnabled()
    expect(screen.getAllByText(/0 treinos seguidos/)).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    expect(await screen.findByText('Treino registado')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('um treino com séries registadas não se pode desfazer com o botão', async () => {
    abrir('/', { base: { treinos: [{ data: '2026-12-01', planoDia: 'Empurrar', exercicios: 3, series: 9 }] } })
    await navegacao()
    expect(screen.getByText('Treino registado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument()
  })

  it('cumprir a meta da semana dá o bónus de XP e mostra a mensagem', async () => {
    abrir('/', { hoje: QUINTA, base: { treinos: [treino('2026-12-01'), treino('2026-12-03')] } })
    await navegacao()
    expect(screen.getAllByText(/2 treinos seguidos/)).toHaveLength(1)
    expect(screen.getByText('Meta da semana cumprida.')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '2')
    // 2 treinos × 50 + 20 da semana = 120 XP: já é nível 2.
    expect(screen.getByText('Nível 2')).toBeInTheDocument()
    expect(screen.getByText('20/200 XP')).toBeInTheDocument()
  })

  it('o XP dos exercícios registados também conta', async () => {
    abrir('/', { base: { treinos: [treino('2026-12-01', 4, 12)] } })
    await navegacao()
    expect(screen.getByText('70/100 XP')).toBeInTheDocument() // 50 + 4 × 5
  })

  it('num dia de descanso mostra a sugestão, o próximo treino e que conta na mesma', async () => {
    abrir('/', { hoje: QUARTA })
    await navegacao()
    expect(screen.getByRole('heading', { level: 1, name: 'Quarta-feira' })).toBeInTheDocument()
    expect(screen.getByText(/caminhada de 30 minutos/)).toBeInTheDocument()
    expect(screen.getByText(/Próximo treino: Quinta-feira · Costas, bíceps e abdominais/)).toBeInTheDocument()
    expect(screen.getByText(/Conta na mesma para a meta desta semana/)).toBeInTheDocument()
  })

  it('avisa quando a meta já não dá para cumprir (fora da semana de arranque)', async () => {
    abrir('/', { hoje: DOMINGO, inicio: '2026-11-02' })
    await navegacao()
    expect(screen.getByText(/Já não dá para cumprir a meta desta semana/)).toBeInTheDocument()
  })

  it('na semana de arranque não assusta: garante que o streak não se perde', async () => {
    abrir('/', { hoje: DOMINGO, inicio: '2026-11-30' })
    await navegacao()
    expect(screen.getByText(/semana de arranque: mesmo que não cumpras a meta, não perdes o streak/)).toBeInTheDocument()
    expect(screen.queryByText(/Já não dá para cumprir/)).not.toBeInTheDocument()
  })

  it('treinar noutro dia que não o planeado conta na mesma (quarta em vez de terça)', async () => {
    const { user } = abrir('/', { hoje: QUARTA })
    await navegacao()
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    expect(await screen.findByText('Treino registado')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '1')
  })

  it('a semana seguinte conta o streak da anterior', async () => {
    // Semana de 23 nov cumprida (terça e quinta) + hoje, terça 1 dez, já treinou.
    abrir('/', {
      inicio: '2026-11-20',
      base: { treinos: [treino('2026-11-24'), treino('2026-11-26'), treino('2026-12-01')] },
    })
    await navegacao()
    expect(screen.getAllByText(/3 treinos seguidos/)).toHaveLength(1)
  })
})

describe('registar séries atualiza o resto da app', () => {
  it('a primeira série registada faz o treino de hoje existir (o streak sobe sem carregar no botão)', async () => {
    const { user } = abrir('/treino')
    await screen.findByRole('heading', { level: 1, name: 'Treino de hoje' })
    expect(screen.getAllByText(/0 treinos seguidos/).length).toBeGreaterThan(0)

    await user.type(await screen.findByLabelText('Carga em kg, série 1'), '60')
    await user.tab()
    await user.type(screen.getByLabelText('Repetições, série 1'), '8')
    await user.tab()

    expect(await screen.findByText('1 treino seguido')).toBeInTheDocument() // no cabeçalho (texto para leitores de ecrã)
  })
})

describe('ecrã Motivação', () => {
  it('mostra uma frase e permite pedir outra diferente', async () => {
    const { user } = abrir('/motivacao')
    await navegacao()
    const antes = document.querySelector('.quote-text')?.textContent
    expect(antes).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Outra frase' }))
    const depois = document.querySelector('.quote-text')?.textContent
    expect(depois).toBeTruthy()
    expect(depois).not.toBe(antes)
  })

  it('começa sem favoritos e guarda e remove', async () => {
    const { user } = abrir('/motivacao')
    await navegacao()
    expect(await screen.findByText(/Ainda não guardaste nenhuma frase/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('button', { name: 'Guardada' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(screen.getByRole('list', { name: 'Frases favoritas' })).getAllByRole('listitem')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Guardada' }))
    expect(screen.getByText(/Ainda não guardaste nenhuma frase/)).toBeInTheDocument()
  })
})

describe('ecrã Conquistas', () => {
  it('mostra o nível e as medalhas calculadas a partir dos treinos', async () => {
    abrir('/conquistas', { base: { treinos: [treino('2026-12-01', 2, 6)] } })
    await navegacao()
    expect(screen.getByText('Iniciado')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'XP para o próximo nível' })).toHaveAttribute('aria-valuenow', '60')
    expect(screen.getByText(/1 treino registado · 60 XP no total/)).toBeInTheDocument()
    expect(screen.getAllByText('Conquistada')).toHaveLength(1) // só o "Primeiro treino"
    // por conquistar mostra como ganhar e quanto falta
    expect(screen.getByText('Cumpriste 5 treinos. Faltam 4 treinos.')).toBeInTheDocument()
  })

  it('sem treinos nenhuma medalha está conquistada', async () => {
    abrir('/conquistas')
    await navegacao()
    expect(screen.queryByText('Conquistada')).not.toBeInTheDocument()
    expect(screen.getByText('0 treinos registados · 0 XP no total')).toBeInTheDocument()
  })

  it('cinco treinos abrem a medalha dos cinco treinos', async () => {
    abrir('/conquistas', {
      hoje: QUINTA,
      base: { treinos: ['2026-11-24', '2026-11-26', '2026-11-30', '2026-12-01', '2026-12-03'].map((d) => treino(d)) },
    })
    await navegacao()
    expect(screen.getAllByText('Conquistada').length).toBeGreaterThanOrEqual(2)
  })

  it('mostra quem tem a sessão iniciada e permite terminá-la', async () => {
    const { user } = abrir('/conquistas')
    await navegacao()
    expect(screen.getByText('Sessão iniciada como Guilherme.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Terminar sessão' }))
    expect(authAtual.sair).toHaveBeenCalledTimes(1)
  })
})
