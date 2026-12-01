import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DadosContext, type Dados } from '../dados/contexto'
import type { Resultado } from '../dados/tipos'
import { dadosFalsos } from '../test/dadosFalsos'
import { responderQuestionario } from '../test/questionario'
import { Onboarding } from './Onboarding'

function abrir(parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial)
  const aoConcluir = vi.fn()
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <Onboarding aoConcluir={aoConcluir} />
    </DadosContext.Provider>,
  )
  return { dados, aoConcluir, user }
}

const continuar = () => screen.getByRole('button', { name: 'Continuar' })

describe('navegação do questionário', () => {
  it('começa no primeiro passo, sem botão de voltar', () => {
    abrir()
    expect(screen.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progresso do questionário' })).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByText('Passo 1 de 7')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument()
  })

  it('não deixa avançar sem escolher e explica porquê', async () => {
    const { user } = abrir()
    await user.click(continuar())
    expect(screen.getByRole('alert')).toHaveTextContent('Escolhe um objetivo para continuar.')
    expect(screen.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeInTheDocument()
  })

  it('o aviso desaparece depois de escolher', async () => {
    const { user } = abrir()
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /Ganhar força/ }))
    await user.click(continuar())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Qual é o teu nível?' })).toBeInTheDocument()
  })

  it('voltar atrás mantém as respostas', async () => {
    const { user } = abrir()
    await user.click(screen.getByRole('radio', { name: /Perder gordura/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('radio', { name: /Perder gordura/ })).toBeChecked()
  })

  it('o foco vai para o título quando muda de passo (leitores de ecrã)', async () => {
    const { user } = abrir()
    await user.click(screen.getByRole('radio', { name: /Ganhar músculo/ }))
    await user.click(continuar())
    expect(screen.getByRole('heading', { level: 1, name: 'Qual é o teu nível?' })).toHaveFocus()
  })

  it('cada grupo de opções é um grupo de rádio com nome', () => {
    abrir()
    expect(screen.getByRole('radiogroup', { name: 'Qual é o teu objetivo?' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(4)
  })
})

describe('passo dos dias', () => {
  async function irParaDias() {
    const resultado = abrir()
    await resultado.user.click(screen.getByRole('radio', { name: /Ganhar músculo/ }))
    await resultado.user.click(continuar())
    await resultado.user.click(screen.getByRole('radio', { name: /Intermédio/ }))
    await resultado.user.click(continuar())
    return resultado
  }

  it('não mostra os dias da semana antes de escolher o número de treinos', async () => {
    await irParaDias()
    expect(screen.queryByRole('group', { name: 'Em que dias da semana?' })).not.toBeInTheDocument()
  })

  it('escolher 3 treinos sugere segunda, quarta e sexta', async () => {
    const { user } = await irParaDias()
    await user.click(screen.getByRole('radio', { name: '3' }))
    expect(screen.getByRole('checkbox', { name: 'segunda-feira' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'quarta-feira' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'sexta-feira' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'terça-feira' })).not.toBeChecked()
    expect(screen.getByRole('status')).toHaveTextContent('Escolheste 3 de 3 dias.')
  })

  it('com os dias todos escolhidos, os outros ficam bloqueados até desmarcar um', async () => {
    const { user } = await irParaDias()
    await user.click(screen.getByRole('radio', { name: '2' }))
    expect(screen.getByRole('checkbox', { name: 'sexta-feira' })).toBeDisabled()

    await user.click(screen.getByRole('checkbox', { name: 'quinta-feira' }))
    expect(screen.getByRole('checkbox', { name: 'sexta-feira' })).toBeEnabled()
    await user.click(screen.getByRole('checkbox', { name: 'sexta-feira' }))
    expect(screen.getByRole('checkbox', { name: 'sexta-feira' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'quinta-feira' })).not.toBeChecked()
  })

  it('com dias a menos não deixa avançar', async () => {
    const { user } = await irParaDias()
    await user.click(screen.getByRole('radio', { name: '3' }))
    await user.click(screen.getByRole('checkbox', { name: 'sexta-feira' }))
    await user.click(continuar())
    expect(screen.getByRole('alert')).toHaveTextContent('Escolhe exatamente 3 dias da semana (escolheste 2).')
  })

  it('mudar o número de treinos repõe os dias sugeridos', async () => {
    const { user } = await irParaDias()
    await user.click(screen.getByRole('radio', { name: '2' }))
    await user.click(screen.getByRole('checkbox', { name: 'quinta-feira' }))
    await user.click(screen.getByRole('radio', { name: '4' }))
    expect(screen.getByRole('status')).toHaveTextContent('Escolheste 4 de 4 dias.')
  })
})

describe('passo do corpo', () => {
  async function irParaCorpo() {
    const resultado = abrir()
    const { user } = resultado
    await user.click(screen.getByRole('radio', { name: /Ganhar músculo/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /Intermédio/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: '2' }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /Ginásio completo/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /6 exercícios/ }))
    await user.click(continuar())
    return resultado
  }

  it('mostra os campos e um aviso de privacidade', async () => {
    await irParaCorpo()
    expect(screen.getByRole('heading', { level: 1, name: 'Fala-nos de ti' })).toBeInTheDocument()
    expect(screen.getByLabelText('Idade')).toBeInTheDocument()
    expect(screen.getByLabelText('Altura (cm)')).toBeInTheDocument()
    expect(screen.getByLabelText('Peso (kg)')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Masculino' })).toBeInTheDocument()
    expect(screen.getByText(/mais ninguém os consegue ver/)).toBeInTheDocument()
  })

  it('mostra erros claros em cada campo e não avança', async () => {
    const { user } = await irParaCorpo()
    await user.click(continuar())
    expect(screen.getByText('Escreve a tua idade.')).toBeInTheDocument()
    expect(screen.getByText('Escreve a tua altura em centímetros.')).toBeInTheDocument()
    expect(screen.getByText('Escreve o teu peso em quilogramas.')).toBeInTheDocument()
    expect(screen.getByText('Escolhe uma opção.')).toBeInTheDocument()
    expect(screen.getByText(/tens de dar o teu consentimento/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Fala-nos de ti' })).toBeInTheDocument()
  })

  it('recusa valores fora dos limites', async () => {
    const { user } = await irParaCorpo()
    await user.type(screen.getByLabelText('Idade'), '12')
    await user.type(screen.getByLabelText('Altura (cm)'), '300')
    await user.type(screen.getByLabelText('Peso (kg)'), '10')
    await user.click(continuar())
    expect(screen.getByText('A idade tem de ser um número entre 16 e 100.')).toBeInTheDocument()
    expect(screen.getByText('A altura tem de estar entre 120 e 230 cm.')).toBeInTheDocument()
    expect(screen.getByText('O peso tem de estar entre 30 e 300 kg.')).toBeInTheDocument()
  })

  it('sem consentimento não avança, mesmo com tudo preenchido', async () => {
    const { user } = await irParaCorpo()
    await user.type(screen.getByLabelText('Idade'), '30')
    await user.type(screen.getByLabelText('Altura (cm)'), '180')
    await user.type(screen.getByLabelText('Peso (kg)'), '80,5')
    await user.click(screen.getByRole('radio', { name: 'Masculino' }))
    await user.click(continuar())
    expect(screen.getByText(/tens de dar o teu consentimento/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Fala-nos de ti' })).toBeInTheDocument()
  })

  it('saltar o passo mostra uma confirmação e permite voltar a preencher', async () => {
    const { user } = await irParaCorpo()
    await user.click(screen.getByRole('button', { name: 'Saltar este passo' }))
    expect(screen.getByRole('status')).toHaveTextContent('Escolheste não partilhar estes dados.')
    expect(screen.queryByLabelText('Idade')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Preencher agora' }))
    expect(screen.getByLabelText('Idade')).toBeInTheDocument()
  })

  it('saltar o passo deixa continuar para a revisão', async () => {
    const { user } = await irParaCorpo()
    await user.click(screen.getByRole('button', { name: 'Saltar este passo' }))
    await user.click(continuar())
    expect(screen.getByRole('heading', { level: 1, name: 'O teu plano está pronto' })).toBeInTheDocument()
  })
})

describe('revisão e guardar', () => {
  it('mostra o plano gerado com os dias certos', async () => {
    const { user } = abrir()
    await responderQuestionario(user)
    expect(screen.getByText(/2 treinos por semana · 60 min · Ginásio · Ganhar músculo/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Terça-feira · Corpo inteiro A/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Quinta-feira · Corpo inteiro B/ })).toBeInTheDocument()
    expect(screen.getByText('Agachamento com barra')).toBeInTheDocument()
    expect(screen.queryByText(/trabalho de costas é limitado/)).not.toBeInTheDocument()
  })

  it('mostra a duração estimada de cada treino, dentro do tempo escolhido', async () => {
    const { user } = abrir()
    await responderQuestionario(user) // 60 minutos
    const estimativas = screen.getAllByText(/cerca de \d+ min/)
    expect(estimativas).toHaveLength(2)
    for (const e of estimativas) {
      const minutos = Number(/cerca de (\d+) min/.exec(e.textContent ?? '')?.[1])
      expect(minutos).toBeGreaterThan(20)
      expect(minutos).toBeLessThanOrEqual(66)
    }
  })

  it('em casa sem material, avisa que o trabalho de costas é limitado', async () => {
    const { user } = abrir()
    await responderQuestionario(user, { equipamento: /Em casa, sem material/, nivel: /Iniciante/ })
    expect(screen.getByText(/trabalho de costas é limitado/)).toBeInTheDocument()
  })

  it('guarda o questionário e o plano e avisa a app', async () => {
    const { user, dados, aoConcluir } = abrir()
    await responderQuestionario(user)
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))

    expect(dados.guardarOnboarding).toHaveBeenCalledTimes(1)
    const [respostas, plano] = vi.mocked(dados.guardarOnboarding).mock.calls[0]!
    expect(respostas).toEqual({
      objetivo: 'musculo',
      nivel: 'intermedio',
      diasPorSemana: 2,
      diasSemana: [2, 4],
      equipamento: 'ginasio',
      duracaoMin: 60,
      corpo: null,
    })
    expect(plano.dias).toHaveLength(2)
    expect(aoConcluir).toHaveBeenCalledWith(plano)
  })

  it('envia os dados do corpo quando há consentimento', async () => {
    const { user, dados } = abrir()
    await user.click(screen.getByRole('radio', { name: /Ganhar músculo/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /Intermédio/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: '2' }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /Ginásio completo/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('radio', { name: /6 exercícios/ }))
    await user.click(continuar())

    await user.type(screen.getByLabelText('Idade'), '30')
    await user.type(screen.getByLabelText('Altura (cm)'), '180')
    await user.type(screen.getByLabelText('Peso (kg)'), '80,5')
    await user.click(screen.getByRole('radio', { name: 'Masculino' }))
    await user.click(screen.getByRole('checkbox', { name: /Consinto/ }))
    await user.click(continuar())
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))

    const [respostas] = vi.mocked(dados.guardarOnboarding).mock.calls[0]!
    expect(respostas.corpo).toEqual({ idade: 30, alturaCm: 180, pesoKg: 80.5, sexo: 'masculino' })
  })

  it('mostra o erro se o servidor falhar e deixa tentar de novo', async () => {
    const guardarOnboarding = vi
      .fn<Dados['guardarOnboarding']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: null })
    const { user, aoConcluir } = abrir({ guardarOnboarding })
    await responderQuestionario(user)

    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(aoConcluir).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Confirmar e começar' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))
    expect(guardarOnboarding).toHaveBeenCalledTimes(2)
    expect(aoConcluir).toHaveBeenCalledTimes(1)
  })

  it('toques repetidos em "Confirmar" só guardam uma vez', async () => {
    let terminar: (r: Resultado<null>) => void = () => {}
    const guardarOnboarding = vi.fn<Dados['guardarOnboarding']>(
      () => new Promise<Resultado<null>>((resolve) => (terminar = resolve)),
    )
    const { user, aoConcluir } = abrir({ guardarOnboarding })
    await responderQuestionario(user)

    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))
    const aGuardar = screen.getByRole('button', { name: 'A guardar…' })
    expect(aGuardar).toBeDisabled()
    await user.click(aGuardar)
    expect(guardarOnboarding).toHaveBeenCalledTimes(1)

    terminar({ ok: true, valor: null })
    await vi.waitFor(() => expect(aoConcluir).toHaveBeenCalledTimes(1))
  })

  it('três toques simultâneos em "Confirmar" só guardam uma vez', async () => {
    let terminar: (r: Resultado<null>) => void = () => {}
    const guardarOnboarding = vi.fn<Dados['guardarOnboarding']>(
      () => new Promise<Resultado<null>>((resolve) => (terminar = resolve)),
    )
    const { user } = abrir({ guardarOnboarding })
    await responderQuestionario(user)
    const botao = screen.getByRole('button', { name: 'Confirmar e começar' })
    await act(async () => {
      botao.click()
      botao.click()
      botao.click()
    })
    expect(guardarOnboarding).toHaveBeenCalledTimes(1)
    await act(async () => terminar({ ok: true, valor: null }))
  })

  it('uma falha inesperada (exceção) também dá uma mensagem em vez de rebentar', async () => {
    const guardarOnboarding = vi.fn<Dados['guardarOnboarding']>().mockRejectedValue(new Error('boom'))
    const { user, aoConcluir } = abrir({ guardarOnboarding })
    await responderQuestionario(user)
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo correu mal.')
    expect(aoConcluir).not.toHaveBeenCalled()
  })

  it('voltar da revisão mantém tudo e permite mudar uma resposta', async () => {
    const { user } = abrir()
    await responderQuestionario(user)
    await user.click(screen.getByRole('button', { name: 'Voltar' })) // corpo
    await user.click(screen.getByRole('button', { name: 'Voltar' })) // duração
    await user.click(screen.getByRole('radio', { name: /4 exercícios/ }))
    await user.click(continuar()) // corpo (continua saltado)
    await user.click(continuar()) // revisão

    // O plano foi refeito com a nova duração: 30 minutos = 4 exercícios por dia.
    expect(screen.getByText(/2 treinos por semana · 30 min/)).toBeInTheDocument()
    for (const titulo of [/Terça-feira/, /Quinta-feira/]) {
      const cartao = screen.getByRole('heading', { name: titulo }).closest('li')!
      expect(within(cartao).getAllByRole('listitem')).toHaveLength(4)
    }
    // As outras respostas mantiveram-se.
    expect(screen.getByText(/Ginásio · Ganhar músculo/)).toBeInTheDocument()
  })
})
