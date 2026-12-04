import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DadosContext, type Dados } from '../dados/contexto'
import type { AlimentoRegistado } from '../nutricao/tipos'
import { PlanoContext } from '../plano/contexto'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'
import { Comida } from './Comida'

const HOJE = new Date('2026-12-01T12:00:00Z')
const corpo = { idade: 30, alturaCm: 180, pesoKg: 80, sexo: 'masculino' as const }

function abrir(o: { parcial?: Partial<Dados>; base?: BaseFalsa } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, o.base ?? {})
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <PlanoContext.Provider value={PLANO_DE_TESTE}>
        <Comida hoje={HOJE} />
      </PlanoContext.Provider>
    </DadosContext.Provider>,
  )
  return { dados, user }
}

const item = (id: string, refeicao: AlimentoRegistado['refeicao'], nome: string, calorias: number, proteinaG: number, data = '2026-12-01'): AlimentoRegistado => ({
  id, data, refeicao, nome, gramas: 100, calorias, proteinaG,
})

const aguardar = () => screen.findByRole('heading', { level: 1, name: 'Comida' })
const secao = (nome: string) => screen.getByRole('region', { name: nome })

/** Procura "frango", escolhe-o e (opcionalmente) muda as gramas. */
async function escolherFrango(user: ReturnType<typeof userEvent.setup>, gramas?: string) {
  await user.type(screen.getByLabelText('Procurar alimento'), 'frango')
  await user.click(await screen.findByRole('button', { name: /Peito de frango grelhado/ }))
  if (gramas !== undefined) {
    const campo = screen.getByLabelText('Quantidade em gramas')
    await user.clear(campo)
    await user.type(campo, gramas)
  }
}

describe('ecrã Comida: o que se vê', () => {
  it('sem nada registado mostra as 5 refeições, o total a zero e convida a definir metas', async () => {
    abrir()
    await aguardar()
    for (const nome of ['Pequeno-almoço', 'Almoço', 'Lanche', 'Jantar', 'Outros']) {
      expect(screen.getByRole('heading', { level: 2, name: nome })).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Definir metas' })).toBeInTheDocument()
    expect(screen.getByText(/Total de hoje:/).parentElement).toHaveTextContent('0 kcal · 0 g de proteína')
  })

  it('mostra só a comida de hoje, por refeição, com subtotais', async () => {
    abrir({
      base: {
        comida: [
          item('1', 'almoco', 'Frango', 248, 46.5),
          item('2', 'almoco', 'Arroz', 195, 4),
          item('3', 'jantar', 'Ovos', 155, 13),
          item('4', 'jantar', 'Ontem', 999, 99, '2026-11-30'),
        ],
      },
    })
    await aguardar()
    const almoco = within(screen.getByRole('list', { name: 'Alimentos: Almoço' }))
    expect(almoco.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getAllByText('Total: 443 kcal · 50,5 g de proteína')).toHaveLength(1)
    expect(screen.queryByText('Ontem')).not.toBeInTheDocument()
    expect(screen.getByText(/Total de hoje:/).parentElement).toHaveTextContent('598 kcal · 63,5 g de proteína')
  })

  it('com metas mostra as duas barras de progresso', async () => {
    abrir({ base: { metas: { calorias: 2500, proteinaG: 160 }, comida: [item('1', 'almoco', 'Frango', 1250, 80)] } })
    await aguardar()
    expect(screen.getByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuetext', '1250 de 2500 kcal')
    expect(screen.getByRole('progressbar', { name: 'Proteína' })).toHaveAttribute('aria-valuetext', '80 de 160 g')
    expect(screen.getByRole('button', { name: 'Editar metas' })).toBeInTheDocument()
  })

  it('se falhar a carregar, diz porquê e deixa tentar outra vez', async () => {
    const carregarComida = vi
      .fn<Dados['carregarComida']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: [] })
    const { user } = abrir({ parcial: { carregarComida } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    await aguardar()
    expect(carregarComida).toHaveBeenCalledTimes(2)
  })
})

describe('adicionar um alimento da tabela', () => {
  it('procura, escolhe, mostra a prévia pelas gramas e regista na refeição certa', async () => {
    const { user, dados } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao almoço' }))
    await escolherFrango(user)

    expect(screen.getByLabelText('Quantidade em gramas')).toHaveValue('150') // a porção habitual
    expect(screen.getByRole('status')).toHaveTextContent('248 kcal · 46,5 g de proteína')

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(dados.adicionarComida).toHaveBeenCalledWith('2026-12-01', {
      refeicao: 'almoco', nome: 'Peito de frango grelhado', gramas: 150, calorias: 248, proteinaG: 46.5,
    })
    const lista = await screen.findByRole('list', { name: 'Alimentos: Almoço' })
    expect(lista).toHaveTextContent('Peito de frango grelhado')
    expect(lista).toHaveTextContent('150 g · 248 kcal · 46,5 g prot.')
    expect(screen.queryByLabelText('Procurar alimento')).not.toBeInTheDocument() // o formulário fechou
  })

  it('a prévia acompanha as gramas, e gramas inválidas bloqueiam o botão', async () => {
    const { user } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao jantar' }))
    await escolherFrango(user, '200')
    expect(screen.getByRole('status')).toHaveTextContent('330 kcal · 62 g de proteína')

    await user.clear(screen.getByLabelText('Quantidade em gramas'))
    await user.type(screen.getByLabelText('Quantidade em gramas'), 'muito')
    expect(screen.getByText('Escreve um número entre 1 e 5000.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeDisabled()
  })

  it('aceita vírgula decimal nas gramas', async () => {
    const { user, dados } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao lanche' }))
    await escolherFrango(user, '100,5')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(dados.adicionarComida).toHaveBeenCalledWith('2026-12-01', expect.objectContaining({ gramas: 100.5, refeicao: 'lanche' }))
  })

  it('sem resultados, avisa e oferece escrever à mão; "Outro alimento" volta à procura', async () => {
    const { user } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao almoço' }))
    await user.type(screen.getByLabelText('Procurar alimento'), 'zzzz')
    expect(screen.getByText(/Nenhum alimento na tua tabela/)).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Procurar alimento'))
    await user.type(screen.getByLabelText('Procurar alimento'), 'arroz')
    await user.click(await screen.findByRole('button', { name: /Arroz cozido/ }))
    await user.click(screen.getByRole('button', { name: 'Outro alimento' }))
    expect(screen.getByLabelText('Procurar alimento')).toBeInTheDocument()
  })

  it('cancelar fecha o formulário sem registar nada', async () => {
    const { user, dados } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao almoço' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Procurar alimento')).not.toBeInTheDocument()
    expect(dados.adicionarComida).not.toHaveBeenCalled()
  })
})

describe('adicionar um alimento à mão', () => {
  async function abrirAMao(user: ReturnType<typeof userEvent.setup>) {
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao almoço' }))
    await user.click(screen.getByRole('button', { name: 'Escrever à mão' }))
  }

  it('regista com os valores escritos (vírgula decimal e gramas em branco)', async () => {
    const { user, dados } = abrir()
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Nome do alimento'), '  Bolo   caseiro ')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '320')
    await user.type(screen.getByLabelText('Proteína (g)'), '5,5')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(dados.adicionarComida).toHaveBeenCalledWith('2026-12-01', {
      refeicao: 'almoco', nome: 'Bolo caseiro', gramas: null, calorias: 320, proteinaG: 5.5,
    })
    expect(await screen.findByRole('list', { name: 'Alimentos: Almoço' })).toHaveTextContent('Bolo caseiro')
  })

  it('mostra todos os erros de uma vez e não regista nada', async () => {
    const { user, dados } = abrir()
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Quantidade em gramas (opcional)'), '0')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '12,5')
    await user.type(screen.getByLabelText('Proteína (g)'), '900')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByText('Escreve o nome do alimento.')).toBeInTheDocument()
    expect(screen.getByText(/As gramas têm de ser um número entre 1 e 5000/)).toBeInTheDocument()
    expect(screen.getByText(/As calorias têm de ser um número inteiro entre 0 e 5000/)).toBeInTheDocument()
    expect(screen.getByText(/A proteína tem de ser um número entre 0 e 500/)).toBeInTheDocument()
    expect(dados.adicionarComida).not.toHaveBeenCalled()
  })

  it('"0 calorias e 0 proteína" é válido (por exemplo, água ou café)', async () => {
    const { user, dados } = abrir()
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Nome do alimento'), 'Café')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '0')
    await user.type(screen.getByLabelText('Proteína (g)'), '0')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(dados.adicionarComida).toHaveBeenCalledTimes(1)
  })

  it('se o servidor recusar, mostra o erro, mantém o que escreveste e deixa tentar outra vez', async () => {
    const adicionarComida = vi
      .fn<Dados['adicionarComida']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Atingiste o limite de 60 alimentos por dia' })
      .mockResolvedValueOnce({ ok: true, valor: null })
    const { user } = abrir({ parcial: { adicionarComida } })
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Nome do alimento'), 'Pão')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '100')
    await user.type(screen.getByLabelText('Proteína (g)'), '3')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('limite de 60 alimentos por dia')
    expect(screen.getByLabelText('Nome do alimento')).toHaveValue('Pão')

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() => expect(screen.queryByLabelText('Nome do alimento')).not.toBeInTheDocument())
    expect(adicionarComida).toHaveBeenCalledTimes(2)
  })

  it('toques repetidos e rápidos só registam uma vez', async () => {
    let terminar: () => void = () => {}
    const adicionarComida = vi.fn<Dados['adicionarComida']>(
      () => new Promise((resolve) => { terminar = () => resolve({ ok: true, valor: null }) }),
    )
    const { user } = abrir({ parcial: { adicionarComida } })
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Nome do alimento'), 'Pão')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '100')
    await user.type(screen.getByLabelText('Proteína (g)'), '3')
    await user.tripleClick(screen.getByRole('button', { name: 'Adicionar' }))
    terminar()
    await waitFor(() => expect(adicionarComida).toHaveBeenCalledTimes(1))
  })

  it('se ficou guardado mas o ecrã não atualizou, avisa com clareza', async () => {
    const carregarComida = vi
      .fn<Dados['carregarComida']>()
      .mockResolvedValueOnce({ ok: true, valor: [] })
      .mockResolvedValueOnce({ ok: false, erro: 'x' })
    const { user } = abrir({ parcial: { carregarComida } })
    await abrirAMao(user)
    await user.type(screen.getByLabelText('Nome do alimento'), 'Pão')
    await user.type(screen.getByLabelText('Calorias (kcal)'), '100')
    await user.type(screen.getByLabelText('Proteína (g)'), '3')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('O alimento ficou guardado, mas não conseguimos atualizar o ecrã')
  })
})

describe('apagar um alimento', () => {
  const base = (): BaseFalsa => ({ comida: [item('1', 'almoco', 'Frango', 248, 46.5), item('2', 'almoco', 'Arroz', 195, 4)] })

  it('tira-o da lista e dos totais', async () => {
    const { user, dados } = abrir({ base: base() })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Apagar Frango' }))
    expect(dados.apagarComida).toHaveBeenCalledWith('1')
    await waitFor(() => expect(screen.queryByText('Frango')).not.toBeInTheDocument())
    expect(screen.getByText(/Total de hoje:/).parentElement).toHaveTextContent('195 kcal · 4 g de proteína')
  })

  it('se falhar, o alimento fica e aparece o erro', async () => {
    const { user } = abrir({
      base: base(),
      parcial: { apagarComida: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) },
    })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Apagar Frango' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(screen.getByText('Frango')).toBeInTheDocument()
  })
})

describe('metas diárias', () => {
  it('sem dados do corpo, não sugere nada e pede que escrevas tu', async () => {
    const { user } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Definir metas' }))
    expect(screen.getByText(/Não deste os teus dados do corpo/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Usar a sugestão' })).not.toBeInTheDocument()
  })

  it('com dados do corpo sugere e "Usar a sugestão" preenche os campos (que continuam editáveis)', async () => {
    const { user, dados } = abrir({ base: { baseDasMetas: { objetivo: 'musculo', corpo } } })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Definir metas' }))
    // 2 dias de treino (plano de teste): metabolismo 1780 x 1,375 x 1,1 = 2692 -> 2700; proteína 80 x 1,8 = 144 -> 145
    expect(screen.getByText(/sugerimos 2700 kcal e 145 g de proteína por dia/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Usar a sugestão' }))
    expect(screen.getByLabelText('Calorias por dia (kcal)')).toHaveValue('2700')

    await user.clear(screen.getByLabelText('Calorias por dia (kcal)'))
    await user.type(screen.getByLabelText('Calorias por dia (kcal)'), '2600')
    await user.click(screen.getByRole('button', { name: 'Guardar metas' }))
    expect(dados.guardarMetas).toHaveBeenCalledWith({ calorias: 2600, proteinaG: 145 })
    expect(await screen.findByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuemax', '2600')
  })

  it('valores fora dos limites mostram erros e não guardam', async () => {
    const { user, dados } = abrir()
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Definir metas' }))
    await user.type(screen.getByLabelText('Calorias por dia (kcal)'), '500')
    await user.type(screen.getByLabelText('Proteína por dia (g)'), '1000')
    await user.click(screen.getByRole('button', { name: 'Guardar metas' }))
    expect(screen.getByText(/As calorias têm de ser um número inteiro entre 1000 e 6000/)).toBeInTheDocument()
    expect(screen.getByText(/A proteína tem de ser um número inteiro entre 20 e 400/)).toBeInTheDocument()
    expect(dados.guardarMetas).not.toHaveBeenCalled()
  })

  it('editar começa com as metas atuais; cancelar não muda nada', async () => {
    const { user, dados } = abrir({ base: { metas: { calorias: 2500, proteinaG: 160 } } })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Editar metas' }))
    expect(screen.getByLabelText('Calorias por dia (kcal)')).toHaveValue('2500')
    expect(screen.getByText(/estimativa para te orientar e não substitui um nutricionista/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(dados.guardarMetas).not.toHaveBeenCalled()
    expect(screen.getByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuemax', '2500')
  })

  it('se guardar falhar, mostra o erro e mantém o formulário', async () => {
    const { user } = abrir({ parcial: { guardarMetas: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) } })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Definir metas' }))
    await user.type(screen.getByLabelText('Calorias por dia (kcal)'), '2500')
    await user.type(screen.getByLabelText('Proteína por dia (g)'), '160')
    await user.click(screen.getByRole('button', { name: 'Guardar metas' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(secao('As tuas metas diárias')).toBeInTheDocument()
  })
})

describe('recentes ao adicionar', () => {
  it('mostra o que registaste nos últimos dias e repete com um toque', async () => {
    const { user, dados } = abrir({ base: { comida: [item('1', 'almoco', 'Frango', 248, 46.5, '2026-11-28')] } })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao jantar' }))
    const recentes = await screen.findByRole('list', { name: 'Alimentos recentes' })
    await user.click(within(recentes).getByRole('button', { name: /Frango/ }))
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() => expect(dados.adicionarComida).toHaveBeenCalledWith('2026-12-01', expect.objectContaining({ nome: 'Frango', refeicao: 'jantar', calorias: 248 })))
    expect(dados.carregarComidaRecente).toHaveBeenCalledWith('2026-11-01')
  })

  it('se os recentes não carregarem, adicionar funciona como antes', async () => {
    const { user } = abrir({ parcial: { carregarComidaRecente: async () => ({ ok: false, erro: 'x' }) } })
    await aguardar()
    await user.click(screen.getByRole('button', { name: 'Adicionar ao jantar' }))
    expect(screen.getByLabelText('Procurar alimento')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Alimentos recentes' })).not.toBeInTheDocument()
  })
})
