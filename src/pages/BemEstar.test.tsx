import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Acesso } from '../bemestar/tipos'
import { DadosContext, type Dados } from '../dados/contexto'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { BemEstar } from './BemEstar'

const HOJE = new Date('2026-12-02T12:00:00Z')

function abrir(base: BaseFalsa = {}, parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, base)
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <BemEstar hoje={HOJE} />
    </DadosContext.Provider>,
  )
  return { dados, user }
}

const comConsentimento = (resto: Partial<Acesso> = {}): BaseFalsa => ({ acesso: { consentimento: true, ...resto } })

describe('consentimento', () => {
  it('sem consentimento só se vê a explicação e nada se guarda até aceitar', async () => {
    const { dados, user } = abrir()
    expect(await screen.findByText('Antes de começares')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sono' })).not.toBeInTheDocument()
    expect(dados.carregarSono).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Aceito guardar estes dados' }))
    expect(await screen.findByRole('button', { name: 'Sono' })).toBeInTheDocument()
    expect(dados.darConsentimentoBemEstar).toHaveBeenCalledTimes(1)
  })

  it('toques repetidos em aceitar só enviam um pedido', async () => {
    // O pedido fica pendente até o teste o libertar: o botão não desaparece entre os dois toques.
    let libertar: () => void = () => {}
    const darConsentimentoBemEstar = vi.fn<Dados['darConsentimentoBemEstar']>(
      () => new Promise((resolver) => { libertar = () => resolver({ ok: true, valor: null }) }),
    )
    const { user } = abrir({}, { darConsentimentoBemEstar })
    const botao = await screen.findByRole('button', { name: 'Aceito guardar estes dados' })
    await user.click(botao)
    await user.click(botao)
    expect(darConsentimentoBemEstar).toHaveBeenCalledTimes(1)
    libertar()
  })
})

describe('aviso do teste grátis', () => {
  it('mostra os dias que faltam', async () => {
    abrir(comConsentimento({ testeAte: '2026-12-08T10:00:00Z' }))
    expect(await screen.findByText('Teste grátis: faltam 6 dias.')).toBeInTheDocument()
  })

  it('terminado sem pagamento: aviso e tudo continua aberto', async () => {
    abrir(comConsentimento({ testeAte: '2026-11-20T10:00:00Z' }))
    expect(await screen.findByText(/acesso livre/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Guardar sono' })).toBeInTheDocument()
  })

  it('bloqueado: só se vê e apaga, não há formulário', async () => {
    abrir({
      acesso: { consentimento: true, testeAte: '2026-11-20T10:00:00Z', paywallAtivo: true, temAcesso: false },
      sono: [{ data: '2026-12-01', deitou: '23:00', acordou: '07:00', minutos: 480, qualidade: 4 }],
    })
    expect(await screen.findByText(/não acrescentar novos/)).toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Registos de sono' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar sono' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Apagar o sono de/ })).toBeInTheDocument()
  })
})

describe('sono', () => {
  it('guarda e mostra o registo com a duração e a média', async () => {
    const { dados, user } = abrir(comConsentimento())
    await screen.findByRole('button', { name: 'Guardar sono' })
    expect(screen.getByText('Dormiste 8 h.')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /^4 de 5/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar sono' }))

    expect(await screen.findByText('Sono guardado.')).toBeInTheDocument()
    expect(dados.guardarSono).toHaveBeenCalledWith('2026-12-02', { deitou: '23:00', acordou: '07:00', qualidade: 4 })
    const lista = await screen.findByRole('list', { name: 'Registos de sono' })
    expect(within(lista).getByText(/8 h/)).toBeInTheDocument()
    expect(screen.getByLabelText('Resumo do sono')).toHaveTextContent('Média dos últimos 7 dias: 8 h')
  })

  it('pede a qualidade antes de guardar e não envia nada', async () => {
    const { dados, user } = abrir(comConsentimento())
    await user.click(await screen.findByRole('button', { name: 'Guardar sono' }))
    expect(screen.getByText('Escolhe como dormiste.')).toBeInTheDocument()
    expect(dados.guardarSono).not.toHaveBeenCalled()
  })

  it('recusa horas que dão uma duração impossível', async () => {
    const { dados, user } = abrir(comConsentimento())
    const acordou = await screen.findByLabelText('Acordei às')
    await user.clear(acordou)
    await user.type(acordou, '23:10')
    await user.click(screen.getByRole('radio', { name: /^3 de 5/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar sono' }))
    expect(screen.getByText(/entre 30 minutos e 18 horas/)).toBeInTheDocument()
    expect(dados.guardarSono).not.toHaveBeenCalled()
  })

  it('apagar uma entrada tira-a da lista', async () => {
    const { dados, user } = abrir({
      ...comConsentimento(),
      sono: [{ data: '2026-12-01', deitou: '23:00', acordou: '07:00', minutos: 480, qualidade: 4 }],
    })
    await user.click(await screen.findByRole('button', { name: /Apagar o sono de/ }))
    await waitFor(() => expect(dados.apagarEntradaBemEstar).toHaveBeenCalledWith('sono', '2026-12-01'))
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Registos de sono' })).not.toBeInTheDocument())
  })

  it('mostra o erro do servidor se guardar falhar', async () => {
    const { user } = abrir(comConsentimento(), {
      guardarSono: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }),
    })
    await screen.findByRole('button', { name: 'Guardar sono' })
    await user.click(screen.getByRole('radio', { name: /^4 de 5/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar sono' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
  })
})

describe('corpo', () => {
  it('guarda o peso com vírgula e mostra a variação em relação ao registo anterior', async () => {
    const { dados, user } = abrir({
      ...comConsentimento(),
      corpo: [{ data: '2026-12-01', pesoKg: 78.8, cinturaCm: null }],
    })
    await user.click(await screen.findByRole('button', { name: 'Corpo' }))
    await user.type(await screen.findByLabelText('Peso (kg)'), '78,4')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Peso guardado.')).toBeInTheDocument()
    expect(dados.guardarCorpo).toHaveBeenCalledWith('2026-12-02', { pesoKg: 78.4, cinturaCm: null })
    const lista = await screen.findByRole('list', { name: 'Registos de peso' })
    expect(within(lista).getByText(/−0,4 kg/)).toBeInTheDocument()
  })

  it('recusa um peso absurdo', async () => {
    const { dados, user } = abrir(comConsentimento())
    await user.click(await screen.findByRole('button', { name: 'Corpo' }))
    await user.type(await screen.findByLabelText('Peso (kg)'), '5')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText(/entre 25 e 400/)).toBeInTheDocument()
    expect(dados.guardarCorpo).not.toHaveBeenCalled()
  })
})

describe('gráficos', () => {
  it('peso: com 2 registos aparece o gráfico; com 1 só a dica', async () => {
    const { user } = abrir({ ...comConsentimento(), corpo: [{ data: '2026-12-01', pesoKg: 78.8, cinturaCm: null }] })
    await user.click(await screen.findByRole('button', { name: 'Corpo' }))
    expect(await screen.findByText(/Com 2 ou mais registos/)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Peso:/ })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Peso (kg)'), '78,4')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('img', { name: 'Peso: de 78,8 kg (01/12) para 78,4 kg (02/12).' })).toBeInTheDocument()
  })

  it('sono: o gráfico mostra as noites em horas', async () => {
    abrir({
      ...comConsentimento(),
      sono: [
        { data: '2026-12-01', deitou: '23:00', acordou: '06:30', minutos: 450, qualidade: 4 },
        { data: '2026-12-02', deitou: '23:00', acordou: '07:00', minutos: 480, qualidade: 4 },
      ],
    })
    expect(await screen.findByRole('img', { name: 'Sono: de 7,5 h (01/12) para 8 h (02/12).' })).toBeInTheDocument()
  })
})

describe('padrões', () => {
  const diarioDe = (data: string, energia: number) => ({ data, energia, humor: 3, nota: null })
  const treinoDe = (data: string) => ({ data, planoDia: null, exercicios: 0, series: 0 })

  it('sem dados suficientes explica o que falta, sem inventar conclusões', async () => {
    const { user } = abrir(comConsentimento())
    await user.click(await screen.findByRole('button', { name: 'Padrões' }))
    expect(await screen.findByText(/Ainda não há dados para comparar/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Padrões' })).not.toBeInTheDocument()
    expect(screen.getByText(/não provam que uma coisa causa a outra/)).toBeInTheDocument()
  })

  it('compara a energia em dias com e sem treino quando há dados', async () => {
    const { user } = abrir({
      ...comConsentimento(),
      diario: [
        diarioDe('2026-11-01', 5), diarioDe('2026-11-02', 4), diarioDe('2026-11-03', 5), diarioDe('2026-11-04', 4),
        diarioDe('2026-11-05', 2), diarioDe('2026-11-06', 3), diarioDe('2026-11-07', 2), diarioDe('2026-11-08', 3),
      ],
      treinos: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'].map(treinoDe),
    })
    await user.click(await screen.findByRole('button', { name: 'Padrões' }))
    const lista = await screen.findByRole('list', { name: 'Padrões' })
    expect(within(lista).getByText('Energia e treino')).toBeInTheDocument()
    expect(lista).toHaveTextContent('4,5 de 5 (4 dias)')
    expect(lista).toHaveTextContent('2,5 de 5 (4 dias)')
  })

  it('se carregar falhar, mostra o erro e deixa tentar outra vez', async () => {
    const { user } = abrir(comConsentimento(), { carregarTreinos: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) })
    await user.click(await screen.findByRole('button', { name: 'Padrões' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(screen.getByRole('button', { name: 'Tentar outra vez' })).toBeInTheDocument()
  })
})

describe('diário', () => {
  it('guarda energia, humor e nota', async () => {
    const { dados, user } = abrir(comConsentimento())
    await user.click(await screen.findByRole('button', { name: 'Diário' }))
    const energia = await screen.findByRole('group', { name: 'Energia' })
    await user.click(within(energia).getByRole('radio', { name: /^4 de 5/ }))
    const humor = screen.getByRole('group', { name: 'Humor' })
    await user.click(within(humor).getByRole('radio', { name: /^3 de 5/ }))
    await user.type(screen.getByLabelText('Nota (opcional)'), 'Dia bom')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Diário guardado.')).toBeInTheDocument()
    expect(dados.guardarDiario).toHaveBeenCalledWith('2026-12-02', { energia: 4, humor: 3, nota: 'Dia bom' })
  })

  it('pede energia e humor', async () => {
    const { dados, user } = abrir(comConsentimento())
    await user.click(await screen.findByRole('button', { name: 'Diário' }))
    await user.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Escolhe o teu nível de energia.')).toBeInTheDocument()
    expect(screen.getByText('Escolhe como te sentes.')).toBeInTheDocument()
    expect(dados.guardarDiario).not.toHaveBeenCalled()
  })
})

describe('erros de carregamento', () => {
  it('se o acesso falhar mostra o erro e deixa tentar outra vez', async () => {
    abrir({}, { carregarAcesso: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(screen.getByRole('button', { name: 'Tentar outra vez' })).toBeInTheDocument()
  })
})
