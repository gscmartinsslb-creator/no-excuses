import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext, type Dados } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/*
 * Testes de integração: usam o ComPerfil verdadeiro (e por isso as ligações verdadeiras entre o
 * formulário, o plano, a base de dados e o ecrã Treino) com uma base de dados falsa COM MEMÓRIA.
 */

function abrir(o: { parcial?: Partial<Dados>; base?: BaseFalsa } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, o.base ?? {})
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

const botaoAdicionar = () => screen.findByRole('button', { name: 'Adicionar exercício meu' })

/** Escreve no formulário (por omissão, um exercício válido) e submete. */
async function preencherEGuardar(
  user: ReturnType<typeof userEvent.setup>,
  campos: { nome?: string; grupo?: string; video?: string } = {},
) {
  await user.type(screen.getByLabelText('Nome do exercício'), campos.nome ?? 'Remada no TRX')
  await user.selectOptions(screen.getByLabelText('Grupo muscular'), campos.grupo ?? 'costas')
  if (campos.video) await user.type(screen.getByLabelText('Link do vídeo (opcional)'), campos.video)
  await user.click(screen.getByRole('button', { name: 'Guardar exercício' }))
}

beforeEach(() => {
  // O plano de teste tem treino à terça e à quinta; a data real do computador decide o dia mostrado.
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('adicionar um exercício meu', () => {
  it('mostra o botão no ecrã Treino', async () => {
    abrir()
    expect(await botaoAdicionar()).toBeInTheDocument()
  })

  it('abre o formulário, diz onde o exercício vai ficar e fecha ao cancelar', async () => {
    const { user } = abrir()
    await user.click(await botaoAdicionar())
    expect(screen.getByRole('heading', { name: 'Novo exercício meu' })).toBeInTheDocument()
    expect(screen.getByText('Fica no fim do treino de Terça-feira.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar exercício meu' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('heading', { name: 'Novo exercício meu' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar exercício meu' })).toBeInTheDocument()
  })

  it('guarda, fecha o formulário e o exercício aparece no treino, marcado como "meu"', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user)

    const cartao = await screen.findByRole('button', { name: /Remada no TRX/ })
    expect(cartao).toHaveTextContent('Exercício meu · 3 × 8-12')
    expect(screen.queryByRole('heading', { name: 'Novo exercício meu' })).not.toBeInTheDocument()
    expect(dados.adicionarExercicioProprio).toHaveBeenCalledWith('dia-terca', {
      nome: 'Remada no TRX',
      grupo: 'costas',
      tempo: false,
      videoUrl: null,
      series: 3,
      repsMin: 8,
      repsMax: 12,
      descansoSeg: 60,
    })
  })

  it('vai ler o plano outra vez para mostrar o que ficou guardado', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoAdicionar())
    const antes = vi.mocked(dados.carregarPlanoAtivo).mock.calls.length
    await preencherEGuardar(user)
    await screen.findByRole('button', { name: /Remada no TRX/ })
    expect(vi.mocked(dados.carregarPlanoAtivo).mock.calls.length).toBeGreaterThan(antes)
  })

  it('o exercício novo aparece em último lugar', async () => {
    const { user } = abrir()
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user)
    await screen.findByRole('button', { name: /Remada no TRX/ })
    const nomes = within(screen.getByRole('list', { name: 'Exercícios' }))
      .getAllByRole('button', { expanded: undefined })
      .filter((b) => b.hasAttribute('aria-controls'))
      .map((b) => b.textContent ?? '')
    expect(nomes.at(-1)).toMatch(/Remada no TRX/)
    expect(nomes).toHaveLength(7)
  })

  it('converte o link do YouTube e envia só o endereço de incorporação', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user, { video: 'https://youtu.be/dQw4w9WgXcQ?si=abc' })
    await screen.findByRole('button', { name: /Remada no TRX/ })
    expect(vi.mocked(dados.adicionarExercicioProprio).mock.calls[0]?.[1].videoUrl).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
  })

  it('mostra todos os erros de uma vez e não guarda nada', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoAdicionar())
    await user.click(screen.getByRole('button', { name: 'Guardar exercício' }))
    expect(screen.getByText('O nome precisa de pelo menos 2 caracteres.')).toBeInTheDocument()
    expect(screen.getByText('Escolhe o grupo muscular.')).toBeInTheDocument()
    expect(dados.adicionarExercicioProprio).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Nome do exercício')).toHaveAttribute('aria-invalid', 'true')
  })

  it('recusa um link que não seja do YouTube', async () => {
    const { user, dados } = abrir()
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user, { video: 'https://evil.example.com/video' })
    expect(await screen.findByText(/Usa um link do YouTube/)).toBeInTheDocument()
    expect(dados.adicionarExercicioProprio).not.toHaveBeenCalled()
  })

  it('o texto das repetições muda para segundos nos exercícios de tempo', async () => {
    const { user } = abrir()
    await user.click(await botaoAdicionar())
    expect(screen.getByLabelText('Mínimo de repetições')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /Medido em segundos/ }))
    expect(screen.getByLabelText('Mínimo de segundos')).toBeInTheDocument()
    expect(screen.getByLabelText('Máximo de segundos')).toBeInTheDocument()
  })

  it('se o servidor recusar, mostra o erro, mantém o que escreveste e deixa tentar outra vez', async () => {
    const adicionarExercicioProprio = vi
      .fn<Dados['adicionarExercicioProprio']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Este dia já tem o máximo de 12 exercícios' })
      .mockResolvedValueOnce({ ok: true, valor: null })
    const { user } = abrir({ parcial: { adicionarExercicioProprio } })
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Este dia já tem o máximo de 12 exercícios')
    expect(screen.getByLabelText('Nome do exercício')).toHaveValue('Remada no TRX')
    expect(screen.getByRole('button', { name: 'Guardar exercício' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Guardar exercício' }))
    expect(adicionarExercicioProprio).toHaveBeenCalledTimes(2)
  })

  it('toques repetidos em "Guardar" só criam um exercício', async () => {
    let terminar: () => void = () => {}
    const adicionarExercicioProprio = vi.fn<Dados['adicionarExercicioProprio']>(
      () =>
        new Promise((resolve) => {
          terminar = () => resolve({ ok: true, valor: null })
        }),
    )
    const { user } = abrir({ parcial: { adicionarExercicioProprio } })
    await user.click(await botaoAdicionar())
    await user.type(screen.getByLabelText('Nome do exercício'), 'Remada no TRX')
    await user.selectOptions(screen.getByLabelText('Grupo muscular'), 'costas')
    const guardar = screen.getByRole('button', { name: 'Guardar exercício' })
    await act(async () => {
      guardar.click()
      guardar.click()
      guardar.click()
    })
    expect(adicionarExercicioProprio).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'A guardar…' })).toBeDisabled()
    await act(async () => terminar())
  })

  it('se o exercício ficou guardado mas o ecrã não atualizou, avisa com clareza', async () => {
    const carregarPlanoAtivo = vi
      .fn<Dados['carregarPlanoAtivo']>()
      .mockImplementationOnce(async () => ({ ok: true, valor: (await dadosFalsos().carregarPlanoAtivo()).ok ? ({ diasPorSemana: 2, dias: [{ id: 'dia-terca', posicao: 1, diaSemana: 2, nome: 'Empurrar', foco: 'Peito', exercicios: [{ exercicioKey: 'supino-plano', series: 3, repsMin: 8, repsMax: 12, descansoSeg: 60 }] }] }) : null }))
      .mockResolvedValue({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    const { user } = abrir({ parcial: { carregarPlanoAtivo } })
    await user.click(await botaoAdicionar())
    await preencherEGuardar(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(/ficou guardado, mas não foi possível atualizar o ecrã/)
  })
})

describe('registar séries num exercício meu', () => {
  const comProprio: BaseFalsa = {
    plano: {
      diasPorSemana: 2,
      proprios: { 'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false, videoUrl: null } },
      dias: [
        {
          id: 'dia-terca',
          posicao: 1,
          diaSemana: 2,
          nome: 'Empurrar',
          foco: 'Peito, ombros e tríceps',
          exercicios: [
            { exercicioKey: 'supino-plano', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 },
            { id: 'pe-1', exercicioKey: 'u:abc', series: 2, repsMin: 8, repsMax: 12, descansoSeg: 60 },
          ],
        },
        {
          id: 'dia-quinta',
          posicao: 2,
          diaSemana: 4,
          nome: 'Puxar',
          foco: 'Costas',
          exercicios: [{ exercicioKey: 'remada-barra', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
        },
      ],
    },
  }

  it('guarda a série com a chave do exercício próprio', async () => {
    const { user, dados } = abrir({ base: comProprio })
    await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    await user.type(await screen.findByLabelText('Carga em kg, série 1'), '0')
    await user.tab()
    await user.type(screen.getByLabelText('Repetições, série 1'), '10')
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledWith(
      '2026-12-01',
      'Empurrar',
      expect.objectContaining({ exercicioKey: 'u:abc', numero: 1, reps: 10, pesoKg: 0 }),
    )
  })

  it('a carga pode ficar em branco (conta como 0 kg)', async () => {
    const { user, dados } = abrir({ base: comProprio })
    await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    await user.type(await screen.findByLabelText('Repetições, série 1'), '10')
    await user.tab()
    await user.tab()
    expect(dados.registarSerie).toHaveBeenCalledWith(
      '2026-12-01',
      'Empurrar',
      expect.objectContaining({ exercicioKey: 'u:abc', reps: 10, pesoKg: 0 }),
    )
  })

  it('um exercício meu em segundos fala em segundos', async () => {
    const base: BaseFalsa = structuredClone(comProprio)
    base.plano!.proprios = { 'u:abc': { nome: 'Prancha lenta', grupo: 'core', tempo: true, videoUrl: null } }
    abrir({ base })
    const cartao = await screen.findByRole('button', { name: /Prancha lenta/ })
    expect(cartao).toHaveTextContent('8-12 s')
    cartao.click()
    expect(await screen.findByLabelText('Segundos, série 1')).toBeInTheDocument()
  })
})

describe('remover um exercício meu', () => {
  const base: BaseFalsa = {
    plano: {
      diasPorSemana: 2,
      proprios: { 'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false, videoUrl: null } },
      dias: [
        {
          id: 'dia-terca',
          posicao: 1,
          diaSemana: 2,
          nome: 'Empurrar',
          foco: 'Peito, ombros e tríceps',
          exercicios: [
            { exercicioKey: 'supino-plano', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 },
            { id: 'pe-1', exercicioKey: 'u:abc', series: 2, repsMin: 8, repsMax: 12, descansoSeg: 60 },
          ],
        },
        {
          id: 'dia-quinta',
          posicao: 2,
          diaSemana: 4,
          nome: 'Puxar',
          foco: 'Costas',
          exercicios: [{ exercicioKey: 'remada-barra', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
        },
      ],
    },
  }

  async function abrirOExercicio() {
    const r = abrir({ base })
    await r.user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    return r
  }

  it('só os exercícios meus têm o botão de remover', async () => {
    const { user } = abrir({ base })
    await user.click(await screen.findByRole('button', { name: /Supino plano/ }))
    expect(screen.queryByRole('button', { name: 'Remover do plano' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Remada no TRX/ }))
    expect(screen.getByRole('button', { name: 'Remover do plano' })).toBeInTheDocument()
  })

  it('pede confirmação e explica que o histórico fica', async () => {
    const { user, dados } = await abrirOExercicio()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    expect(screen.getByText(/Tirar «Remada no TRX» do teu plano\? O que já registaste continua guardado/)).toBeInTheDocument()
    expect(dados.removerExercicioProprio).not.toHaveBeenCalled()
  })

  it('cancelar não remove nada', async () => {
    const { user, dados } = await abrirOExercicio()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(dados.removerExercicioProprio).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Remover do plano' })).toBeInTheDocument()
  })

  it('confirmar remove o exercício e ele desaparece do treino', async () => {
    const { user, dados } = await abrirOExercicio()
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /Remada no TRX/ })).not.toBeInTheDocument())
    expect(dados.removerExercicioProprio).toHaveBeenCalledWith('pe-1')
    expect(screen.getByRole('button', { name: /Supino plano/ })).toBeInTheDocument() // os outros ficam
  })

  it('se falhar, mostra o erro e o exercício continua lá', async () => {
    const removerExercicioProprio = vi
      .fn<Dados['removerExercicioProprio']>()
      .mockResolvedValue({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    const r = abrir({ base, parcial: { removerExercicioProprio } })
    await r.user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    await r.user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    await r.user.click(screen.getByRole('button', { name: 'Remover do plano' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.getByRole('button', { name: /Remada no TRX/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remover do plano' })).toBeEnabled()
  })
})

describe('dia de descanso', () => {
  it('o exercício junta-se ao próximo treino que está a ser mostrado', async () => {
    vi.setSystemTime(new Date('2026-12-02T12:00:00Z')) // quarta: o treino mostrado é o de quinta
    const { user, dados } = abrir()
    expect(await screen.findByRole('heading', { level: 1, name: 'Próximo treino: Quinta-feira' })).toBeInTheDocument()
    await user.click(await botaoAdicionar())
    expect(screen.getByText('Fica no fim do treino de Quinta-feira.')).toBeInTheDocument()
    await preencherEGuardar(user)
    await screen.findByRole('button', { name: /Remada no TRX/ })
    expect(dados.adicionarExercicioProprio).toHaveBeenCalledWith('dia-quinta', expect.anything())
  })
})
