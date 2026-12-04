import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { OpenFoodFacts } from '../nutricao/openFoodFacts'
import { AdicionarAlimento } from './AdicionarAlimento'

const produto = { codigo: '5601009969135', nome: 'Iogurte Grego (pingo doce)' }
const alimentoOff = { id: 'off-5601009969135', nome: 'Iogurte Grego (pingo doce)', kcal: 98, prot: 3.3, porcao: 125 }

function abrir(off: Partial<OpenFoodFacts> = {}, aoGuardar = vi.fn(async () => ({ ok: true as const, valor: null }))) {
  const falso: OpenFoodFacts = {
    procurar: vi.fn(async () => ({ ok: true as const, valor: [produto] })),
    carregar: vi.fn(async () => ({ ok: true as const, valor: alimentoOff })),
    ...off,
  }
  const user = userEvent.setup()
  render(<AdicionarAlimento refeicao="lanche" aoGuardar={aoGuardar} aoCancelar={vi.fn()} off={falso} />)
  return { user, off: falso, aoGuardar }
}

const escrever = (user: ReturnType<typeof userEvent.setup>, texto: string) =>
  user.type(screen.getByLabelText('Procurar alimento'), texto)

describe('procurar no Open Food Facts', () => {
  it('só aparece o botão depois de escreveres, e nada é pedido enquanto escreves', async () => {
    const { user, off } = abrir()
    expect(screen.queryByRole('button', { name: 'Procurar no Open Food Facts' })).not.toBeInTheDocument()
    await escrever(user, 'iogurte grego')
    expect(screen.getByRole('button', { name: 'Procurar no Open Food Facts' })).toBeInTheDocument()
    expect(off.procurar).not.toHaveBeenCalled() // sem pesquisa a cada letra
  })

  it('pesquisa, escolhe o produto, vê os valores por 100 g e regista com a atribuição visível', async () => {
    const { user, off, aoGuardar } = abrir()
    await escrever(user, 'iogurte grego')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    expect(off.procurar).toHaveBeenCalledWith('iogurte grego')
    expect(screen.getByText(/© Open Food Facts contributors/)).toBeInTheDocument() // atribuição nos resultados
    expect(screen.getByText(/O texto que escreveste é enviado para lá/)).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: /Iogurte Grego \(pingo doce\)/ }))
    expect(off.carregar).toHaveBeenCalledWith('5601009969135')
    expect(screen.getByLabelText('Quantidade em gramas')).toHaveValue('125') // a porção do produto
    expect(screen.getByRole('status')).toHaveTextContent('123 kcal · 4,1 g de proteína')
    expect(screen.getByText(/Valores de Open Food Facts/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(aoGuardar).toHaveBeenCalledWith({
      refeicao: 'lanche', nome: 'Iogurte Grego (pingo doce)', gramas: 125, calorias: 123, proteinaG: 4.1,
    })
  })

  it('o link de atribuição abre num separador novo, sem ligar à janela de origem', async () => {
    const { user } = abrir()
    await escrever(user, 'iogurte')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    const ligacao = await screen.findByRole('link', { name: 'Open Food Facts' })
    expect(ligacao).toHaveAttribute('target', '_blank')
    expect(ligacao).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('sem produtos em Portugal, diz-o', async () => {
    const { user } = abrir({ procurar: async () => ({ ok: true, valor: [] }) })
    await escrever(user, 'zzzz')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    expect(await screen.findByText('Nenhum produto encontrado em Portugal.')).toBeInTheDocument()
  })

  it('se a pesquisa falhar, mostra o erro e deixa tentar outra vez', async () => {
    const procurar = vi
      .fn<OpenFoodFacts['procurar']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: [produto] })
    const { user } = abrir({ procurar })
    await escrever(user, 'iogurte')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    expect(await screen.findByRole('button', { name: /Iogurte Grego/ })).toBeInTheDocument()
  })

  it('produto sem valores completos: mostra o erro e continua nos resultados', async () => {
    const { user } = abrir({
      carregar: async () => ({ ok: false, erro: 'Este produto não tem valores nutricionais completos. Escreve os valores à mão.' }),
    })
    await escrever(user, 'iogurte')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    await user.click(await screen.findByRole('button', { name: /Iogurte Grego/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('não tem valores nutricionais completos')
    expect(screen.queryByLabelText('Quantidade em gramas')).not.toBeInTheDocument()
  })

  it('mudar o texto limpa os resultados antigos', async () => {
    const { user } = abrir()
    await escrever(user, 'iogurte')
    await user.click(screen.getByRole('button', { name: 'Procurar no Open Food Facts' }))
    await screen.findByRole('button', { name: /Iogurte Grego/ })
    await user.type(screen.getByLabelText('Procurar alimento'), ' natural')
    expect(screen.queryByRole('button', { name: /Iogurte Grego/ })).not.toBeInTheDocument()
  })

  it('toques repetidos no botão só fazem uma pesquisa (o limite deles é baixo)', async () => {
    let terminar: () => void = () => {}
    const procurar = vi.fn<OpenFoodFacts['procurar']>(
      () => new Promise((resolve) => { terminar = () => resolve({ ok: true, valor: [] }) }),
    )
    const { user } = abrir({ procurar })
    await escrever(user, 'iogurte')
    await user.tripleClick(screen.getByRole('button', { name: /Procurar no Open Food Facts|A procurar/ }))
    terminar()
    await waitFor(() => expect(procurar).toHaveBeenCalledTimes(1))
  })

  it('a tabela própria continua a funcionar sem tocar no Open Food Facts', async () => {
    const { user, off } = abrir()
    await escrever(user, 'frango')
    await user.click(await screen.findByRole('button', { name: /Peito de frango grelhado/ }))
    expect(screen.queryByText(/Valores de Open Food Facts/)).not.toBeInTheDocument()
    expect(off.procurar).not.toHaveBeenCalled()
    expect(off.carregar).not.toHaveBeenCalled()
  })
})

describe('ler código de barras', () => {
  async function abrirLeitor(off: Partial<OpenFoodFacts> = {}) {
    const r = abrir(off)
    await r.user.click(screen.getByRole('button', { name: 'Ler código de barras' }))
    return r
  }

  it('o código escrito leva ao produto e daí às gramas, com a atribuição', async () => {
    const { user, off, aoGuardar } = await abrirLeitor()
    await user.type(screen.getByLabelText('Ou escreve o código'), '5601009969135')
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(off.carregar).toHaveBeenCalledWith('5601009969135')
    expect(await screen.findByLabelText('Quantidade em gramas')).toHaveValue('125')
    expect(screen.getByText(/Valores de Open Food Facts/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(aoGuardar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'Iogurte Grego (pingo doce)', gramas: 125 }))
  })

  it('um código desconhecido mostra o erro e fica no leitor para tentar outro', async () => {
    const carregar = vi
      .fn<OpenFoodFacts['carregar']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Não encontrámos este código no Open Food Facts. Escreve os valores à mão.' })
      .mockResolvedValueOnce({ ok: true, valor: alimentoOff })
    const { user } = await abrirLeitor({ carregar })
    await user.type(screen.getByLabelText('Ou escreve o código'), '1234567890123')
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não encontrámos este código')

    await user.clear(screen.getByLabelText('Ou escreve o código'))
    await user.type(screen.getByLabelText('Ou escreve o código'), '5601009969135')
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(await screen.findByLabelText('Quantidade em gramas')).toBeInTheDocument()
  })

  it('"Voltar" regressa à procura sem pedir nada', async () => {
    const { user, off } = await abrirLeitor()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByLabelText('Procurar alimento')).toBeInTheDocument()
    expect(off.carregar).not.toHaveBeenCalled()
  })
})

describe('recentes', () => {
  const RECENTES = [
    { nome: 'Peito de frango grelhado', gramas: 150, calorias: 248, proteinaG: 46.5 },
    { nome: 'Sopa da avó', gramas: null, calorias: 300, proteinaG: 20 },
  ]

  function abrirComRecentes(recentes: typeof RECENTES | [] = RECENTES) {
    const aoGuardar = vi.fn(async () => ({ ok: true as const, valor: null }))
    const user = userEvent.setup()
    render(<AdicionarAlimento refeicao="jantar" aoGuardar={aoGuardar} aoCancelar={vi.fn()} recentes={recentes} />)
    return { user, aoGuardar }
  }

  it('repete um recente com gramas: preenche a última quantidade e dá o mesmo total', async () => {
    const { user, aoGuardar } = abrirComRecentes()
    const lista = screen.getByRole('list', { name: 'Alimentos recentes' })
    await user.click(within(lista).getByRole('button', { name: /Peito de frango grelhado/ }))
    expect(screen.getByLabelText('Quantidade em gramas')).toHaveValue('150')
    expect(screen.getByRole('status')).toHaveTextContent('248 kcal · 46,5 g de proteína')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(aoGuardar).toHaveBeenCalledWith({ refeicao: 'jantar', nome: 'Peito de frango grelhado', gramas: 150, calorias: 248, proteinaG: 46.5 })
  })

  it('um recente com gramas lembra a origem possível (Open Food Facts) e a confirmação na embalagem', async () => {
    const { user } = abrirComRecentes()
    const lista = screen.getByRole('list', { name: 'Alimentos recentes' })
    await user.click(within(lista).getByRole('button', { name: /Peito de frango grelhado/ }))
    expect(screen.getByText(/Open Food Facts contributors/)).toBeInTheDocument()
  })

  it('repete um recente sem gramas: abre o formulário à mão com os totais', async () => {
    const { user, aoGuardar } = abrirComRecentes()
    await user.click(screen.getByRole('button', { name: /Sopa da avó/ }))
    expect(screen.getByLabelText('Nome do alimento')).toHaveValue('Sopa da avó')
    expect(screen.getByLabelText('Calorias (kcal)')).toHaveValue('300')
    expect(screen.getByLabelText('Proteína (g)')).toHaveValue('20')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(aoGuardar).toHaveBeenCalledWith(expect.objectContaining({ refeicao: 'jantar', nome: 'Sopa da avó', calorias: 300, proteinaG: 20 }))
  })

  it('sem recentes não aparece a lista', () => {
    abrirComRecentes([])
    expect(screen.queryByRole('list', { name: 'Alimentos recentes' })).not.toBeInTheDocument()
  })

  it('ao escrever na procura, os recentes saem do caminho', async () => {
    const { user } = abrirComRecentes()
    await escrever(user, 'banana')
    expect(screen.queryByRole('list', { name: 'Alimentos recentes' })).not.toBeInTheDocument()
  })
})
