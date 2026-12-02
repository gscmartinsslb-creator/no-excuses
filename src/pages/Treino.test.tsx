import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { PlanoContext } from '../plano/contexto'
import { ProgressoProvider } from '../progresso/ProgressoProvider'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'
import { Treino } from './Treino'

const TERCA = new Date('2026-12-01T12:00:00Z')
const QUARTA = new Date('2026-12-02T12:00:00Z')
const QUINTA = new Date('2026-12-03T12:00:00Z')

function abrir(o: { hoje?: Date; base?: BaseFalsa; dados?: Partial<Dados> } = {}) {
  const dados = dadosFalsos(o.dados ?? {}, o.base ?? {})
  const hoje = o.hoje ?? TERCA
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <ProgressoProvider hoje={hoje.toISOString().slice(0, 10)} meta={2} inicio="2026-11-30">
            <Treino hoje={hoje} />
          </ProgressoProvider>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user }
}

// Margem larga: com o computador ocupado (suite completa em paralelo) o ecrã demora mais de 1 s a carregar.
const carga = (n: number) => screen.findByLabelText(`Carga em kg, série ${n}`, {}, { timeout: 4000 })
const reps = (n: number) => screen.getByLabelText(`Repetições, série ${n}`)

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('o que se mostra ao abrir', () => {
  it('mostra o treino de hoje, com o primeiro exercício aberto', async () => {
    abrir()
    expect(await screen.findByRole('heading', { level: 1, name: 'Treino de hoje' })).toBeInTheDocument()
    expect(screen.getByText('Peito, ombros e tríceps')).toBeInTheDocument()
    expect(await carga(1)).toBeInTheDocument()
    expect(screen.getAllByLabelText(/Carga em kg, série/)).toHaveLength(4) // supino plano: 4 séries
    expect(screen.getByRole('button', { name: /Supino plano com barra/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('mostra "a carregar" e só depois os campos', async () => {
    let terminar: () => void = () => {}
    const carregarSeriesDoDia = vi.fn<Dados['carregarSeriesDoDia']>(
      () =>
        new Promise((resolve) => {
          terminar = () => resolve({ ok: true, valor: [] })
        }),
    )
    abrir({ dados: { carregarSeriesDoDia } })
    expect(await screen.findByText('A carregar os teus registos…', {}, { timeout: 4000 })).toBeInTheDocument()
    // O texto aparece antes de o pedido sair (o efeito corre logo a seguir): só se "termina" depois de ele existir.
    await waitFor(() => expect(carregarSeriesDoDia).toHaveBeenCalled(), { timeout: 4000 })
    expect(screen.queryByLabelText('Carga em kg, série 1')).not.toBeInTheDocument()
    await act(async () => terminar())
    expect(await carga(1)).toBeInTheDocument()
  })
  it('"última vez" é o treino mais recente ANTES de hoje e o gráfico mostra a evolução', async () => {
    abrir({
      base: {
        historico: [
          { exercicioKey: 'supino-plano', data: '2026-11-17', pesoKg: 55, reps: 8 },
          { exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 },
          { exercicioKey: 'supino-plano', data: '2026-12-01', pesoKg: 70, reps: 3 }, // hoje: não conta como "última vez"
        ],
      },
    })
    expect(await screen.findByText('Última vez: 60 kg × 8')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /de 55 kg para 70 kg em 3 treinos/ })).toBeInTheDocument()
    // A carga da última vez aparece como sugestão nos campos vazios.
    expect((await carga(1)).getAttribute('placeholder')).toBe('60')
  })

  it('sem histórico diz que é a primeira vez e não mostra gráfico', async () => {
    abrir()
    expect(await screen.findByText('Primeira vez neste exercício')).toBeInTheDocument()
    // O boneco do exercício é uma imagem; o gráfico de evolução é que não pode aparecer.
    expect(screen.queryByRole('img', { name: /evolução|Evolução|kg|repetições/i })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Ilustração animada do exercício/ })).toBeInTheDocument()
  })

  it('preenche as séries que já guardaste hoje', async () => {
    abrir({ base: { series: [{ data: '2026-12-01', exercicioKey: 'supino-plano', numero: 2, reps: 6, pesoKg: 62.5 }] } })
    expect(await carga(2)).toHaveValue('62.5')
    expect(reps(2)).toHaveValue('6')
    expect(screen.getByText('Série 2 guardada')).toBeInTheDocument()
    expect(await carga(1)).toHaveValue('')
  })

  it('abre um exercício de cada vez', async () => {
    const { user } = abrir()
    await carga(1)
    const segundo = screen.getByRole('button', { name: /Supino inclinado/ })
    await user.click(segundo)
    expect(segundo).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Supino plano/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('se falhar a carregar os registos, mostra o erro e deixa tentar outra vez', async () => {
    const carregarSeriesDoDia = vi
      .fn<Dados['carregarSeriesDoDia']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: [] })
    const { user } = abrir({ dados: { carregarSeriesDoDia } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.queryByLabelText('Carga em kg, série 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(await carga(1)).toBeInTheDocument()
  })
})

describe('guardar séries', () => {
  it('guarda ao sair da linha, com vírgula decimal, a data de hoje e o nome do treino', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '62,5')
    await user.tab() // passa para as repetições (ainda é a mesma linha)
    await user.type(reps(1), '8')
    await user.tab() // sai da linha → guarda

    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
    expect(dados.registarSerie).toHaveBeenCalledWith('2026-12-01', 'Empurrar', {
      exercicioKey: 'supino-plano',
      numero: 1,
      reps: 8,
      pesoKg: 62.5,
    })
    expect(await screen.findByText('Série 1 guardada')).toBeInTheDocument()
  })

  it('passar da carga para as repetições não guarda a meio nem mostra erros', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    expect(dados.registarSerie).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('ao sair da linha só com a carga, explica o que falta e não guarda', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.tab() // sai da linha sem escrever repetições
    expect(await screen.findByRole('alert')).toHaveTextContent('Série 1: Escreve as repetições.')
    expect(dados.registarSerie).not.toHaveBeenCalled()
  })

  it('valores inválidos mostram o erro e não guardam', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), 'abc')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent(/A carga tem de ser um número entre 0 e 1000 kg/)
    expect(dados.registarSerie).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Carga em kg, série 1')).toHaveAttribute('aria-invalid', 'true')
  })

  it('corrigir o valor depois do erro guarda e tira o aviso', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), 'abc')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    await screen.findByRole('alert')

    await user.clear(screen.getByLabelText('Carga em kg, série 1'))
    await user.type(screen.getByLabelText('Carga em kg, série 1'), '60')
    await user.tab()
    await user.tab()
    expect(await screen.findByText('Série 1 guardada')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
  })

  it('guarda sozinha 1 segundo depois de parares de escrever, sem sair da linha', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    expect(dados.registarSerie).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(1100)
    })
    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Série 1 guardada')).toBeInTheDocument()
  })

  it('a auto-gravação com dados incompletos é silenciosa (não incomoda a meio)', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    expect(dados.registarSerie).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('não guarda duas vezes se nada mudou', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    await screen.findByText('Série 1 guardada')

    await user.click(screen.getByLabelText('Carga em kg, série 1'))
    await user.tab()
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
  })

  it('corrigir uma série já guardada atualiza-a (não cria outra)', async () => {
    const { user, dados } = abrir({
      base: { series: [{ data: '2026-12-01', exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }] },
    })
    const campo = await carga(1)
    await user.clear(campo)
    await user.type(campo, '65')
    await user.tab()
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
    expect(dados.registarSerie).toHaveBeenCalledWith('2026-12-01', 'Empurrar', {
      exercicioKey: 'supino-plano',
      numero: 1,
      reps: 8,
      pesoKg: 65,
    })
  })

  it('apagar a carga e as repetições apaga a série guardada', async () => {
    const { user, dados } = abrir({
      base: { series: [{ data: '2026-12-01', exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }] },
    })
    await user.clear(await carga(1))
    await user.tab()
    await user.clear(reps(1))
    await user.tab()
    expect(dados.apagarSerie).toHaveBeenCalledWith('2026-12-01', 'supino-plano', 1)
    expect(screen.queryByText('Série 1 guardada')).not.toBeInTheDocument()
  })

  it('deixar uma linha vazia que nunca foi guardada não pede nada ao servidor', async () => {
    const { user, dados } = abrir()
    await user.click(await carga(1))
    await user.tab()
    await user.tab()
    expect(dados.registarSerie).not.toHaveBeenCalled()
    expect(dados.apagarSerie).not.toHaveBeenCalled()
  })

  it('se o servidor falhar mostra o erro nessa série e a tentativa seguinte guarda', async () => {
    const registarSerie = vi
      .fn<Dados['registarSerie']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValue({ ok: true, valor: null })
    const { user } = abrir({ dados: { registarSerie } })
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent('Série 1: Sem ligação à internet.')
    expect(screen.queryByText('Série 1 guardada')).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Repetições, série 1'))
    await user.tab()
    await user.tab()
    // O valor não mudou desde a falha, mas como nunca ficou guardado, volta a tentar.
    expect(await screen.findByText('Série 1 guardada')).toBeInTheDocument()
    expect(registarSerie).toHaveBeenCalledTimes(2)
  })

  it('fechar e voltar a abrir o exercício não perde o que guardaste', async () => {
    const { user } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    await screen.findByText('Série 1 guardada')

    await user.click(screen.getByRole('button', { name: /Supino plano/ })) // fecha
    expect(screen.queryByLabelText('Carga em kg, série 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Supino plano/ })) // abre
    expect(await carga(1)).toHaveValue('60')
    expect(reps(1)).toHaveValue('8')
  })

  it('fechar o exercício logo depois de escrever também guarda', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    await user.click(screen.getByRole('button', { name: /Supino inclinado/ })) // sai da linha ao tocar noutro exercício
    expect(dados.registarSerie).toHaveBeenCalledTimes(1)
  })

  it('o mesmo número de série em exercícios diferentes não se mistura', async () => {
    const { user, dados } = abrir()
    await user.type(await carga(1), '60')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    await user.click(screen.getByRole('button', { name: /Supino inclinado/ }))
    await user.type(await carga(1), '22')
    await user.tab()
    await user.type(reps(1), '10')
    await user.tab()

    const chamadas = vi.mocked(dados.registarSerie).mock.calls.map((c) => c[2])
    expect(chamadas.map((s) => s.exercicioKey)).toEqual(['supino-plano', 'supino-inclinado'])
    expect(chamadas.map((s) => s.pesoKg)).toEqual([60, 22])
  })
})

describe('exercícios sem carga', () => {
  it('na prancha (em segundos) a carga fica em branco e conta como 0 kg', async () => {
    const { user, dados } = abrir({ hoje: QUINTA })
    await user.click(await screen.findByRole('button', { name: /Prancha/ }))
    await user.type(await screen.findByLabelText('Segundos, série 1'), '40')
    await user.tab()
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledWith('2026-12-03', 'Puxar', {
      exercicioKey: 'prancha',
      numero: 1,
      reps: 40,
      pesoKg: 0,
    })
    expect(screen.getByText('Segundos')).toBeInTheDocument() // o cabeçalho da coluna
  })

  it('a "última vez" de um exercício em segundos mostra segundos', async () => {
    abrir({
      hoje: QUINTA,
      base: { historico: [{ exercicioKey: 'prancha', data: '2026-11-26', pesoKg: 0, reps: 45 }] },
    })
    const prancha = await screen.findByRole('button', { name: /Prancha/ })
    prancha.click()
    expect(await screen.findByText('Última vez: 45 s')).toBeInTheDocument()
  })
})

describe('dia de descanso', () => {
  it('mostra o próximo treino e deixa registar: conta como treino de hoje', async () => {
    const { user, dados } = abrir({ hoje: QUARTA })
    expect(await screen.findByRole('heading', { level: 1, name: 'Próximo treino: Quinta-feira' })).toBeInTheDocument()
    expect(screen.getByText(/Se treinares na mesma, regista as séries aqui: contam como treino de hoje/)).toBeInTheDocument()

    await user.type(await carga(1), '50')
    await user.tab()
    await user.type(reps(1), '8')
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledWith('2026-12-02', 'Puxar', expect.objectContaining({ pesoKg: 50, reps: 8 }))
  })
})

describe('recordes e gráfico de evolução', () => {
  const supino = (data: string, pesoKg: number, reps = 8) => ({ exercicioKey: 'supino-plano', data, pesoKg, reps })

  it('mostra o recorde atual do exercício e marca os recordes no gráfico', async () => {
    abrir({ base: { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60), supino('2026-11-26', 57.5)] } })
    expect(await screen.findByText('Recorde: 60 kg (24/11)')).toBeInTheDocument()
    const grafico = screen.getByRole('img', { name: /Carga: de 55 kg para 57,5 kg em 3 treinos/ })
    expect(grafico).toBeInTheDocument()
    expect(screen.getByText(/Os pontos laranja são recordes/)).toBeInTheDocument()
  })

  it('o recorde é a maior carga de todos os treinos, mesmo que não seja a mais recente', async () => {
    abrir({ base: { historico: [supino('2026-11-17', 100), supino('2026-11-24', 60), supino('2026-11-26', 62.5)] } })
    expect(await screen.findByText('Recorde: 100 kg (17/11)')).toBeInTheDocument()
  })

  it('sem carga registada nunca aparece "Recorde"', async () => {
    abrir()
    await carga(1)
    expect(screen.queryByText(/Recorde:/)).not.toBeInTheDocument()
  })

  it('se o histórico de cargas falhar, não aparece recorde (nunca um valor inventado) e o resto funciona', async () => {
    abrir({
      base: { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60)] },
      dados: { carregarHistoricoDeCargas: async () => ({ ok: false, erro: 'Sem ligação à internet.' }) },
    })
    expect(await screen.findByText('Última vez: 60 kg × 8')).toBeInTheDocument()
    expect(screen.queryByText(/Recorde:/)).not.toBeInTheDocument()
  })

  it('depois de registares uma carga maior, o recorde atualiza-se sozinho', async () => {
    const { user } = abrir({ base: { historico: [supino('2026-11-17', 55), supino('2026-11-24', 60)] } })
    expect(await screen.findByText('Recorde: 60 kg (24/11)')).toBeInTheDocument()
    await user.type(await carga(1), '65')
    await user.tab()
    await user.type(reps(1), '5')
    await user.tab()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(await screen.findByText('Recorde: 65 kg (01/12)')).toBeInTheDocument()
  })

  it('exercícios em tempo, sem carga, mostram a evolução dos segundos', async () => {
    abrir({
      hoje: QUINTA,
      base: {
        historico: [
          { exercicioKey: 'prancha', data: '2026-11-19', pesoKg: 0, reps: 30 },
          { exercicioKey: 'prancha', data: '2026-11-26', pesoKg: 0, reps: 45 },
        ],
      },
    })
    const prancha = await screen.findByRole('button', { name: /Prancha/ })
    prancha.click()
    expect(await screen.findByRole('img', { name: /Tempo: de 30 s para 45 s em 2 treinos/ })).toBeInTheDocument()
    expect(screen.queryByText(/Recorde:/)).not.toBeInTheDocument()
  })
})
