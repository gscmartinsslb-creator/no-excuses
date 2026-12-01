import { describe, expect, it, vi } from 'vitest'
import { alimentoDoProduto, criarOpenFoodFacts, limparTexto, produtosDaPesquisa } from './openFoodFacts'

const resposta = (corpo: unknown, estado = 200) =>
  ({ ok: estado >= 200 && estado < 300, status: estado, json: async () => corpo }) as unknown as Response

describe('limparTexto', () => {
  it('tira tudo o que não é letra, número ou espaço (nada de sintaxe de pesquisa)', () => {
    expect(limparTexto('  iogurte "grego" (natural): -x*  ')).toBe('iogurte grego natural x')
    expect(limparTexto('pão de forma')).toBe('pão de forma')
    expect(limparTexto('"():\\[]{}^~*?/!&|+-')).toBe('')
  })

  it('limita o tamanho', () => {
    expect(limparTexto('a'.repeat(200))).toHaveLength(60)
  })
})

describe('produtosDaPesquisa', () => {
  const hit = (code: unknown, product_name: unknown, brands?: unknown) => ({ code, product_name, brands })

  it('converte, limpa a marca e junta-a ao nome', () => {
    const r = produtosDaPesquisa({ hits: [hit('5601009969135', 'Iogurte Grego', ['xx:pingo-doce'])] })
    expect(r).toEqual([{ codigo: '5601009969135', nome: 'Iogurte Grego (pingo doce)' }])
  })

  it('não repete a marca se já estiver no nome', () => {
    const r = produtosDaPesquisa({ hits: [hit('5601009969135', 'Iogurte Pingo Doce', ['xx:pingo-doce'])] })
    expect(r[0]?.nome).toBe('Iogurte Pingo Doce')
  })

  it('ignora o que estiver mal (sem rebentar): código inválido, sem nome, repetidos, lixo', () => {
    const r = produtosDaPesquisa({
      hits: [hit('abc', 'x'), hit('5601009969135', ''), hit(5601009969135, 'x'), 'lixo', null, hit('5601009969135', 'Bom'), hit('5601009969135', 'Repetido')],
    })
    expect(r).toEqual([{ codigo: '5601009969135', nome: 'Bom' }])
  })

  it('devolve no máximo 8', () => {
    const hits = Array.from({ length: 20 }, (_, i) => hit(String(10000000 + i), `P${i}`))
    expect(produtosDaPesquisa({ hits })).toHaveLength(8)
  })

  it.each([[null], [undefined], ['x'], [{}], [{ hits: 'x' }]])('uma resposta estranha (%j) dá lista vazia', (entrada) => {
    expect(produtosDaPesquisa(entrada)).toEqual([])
  })
})

describe('alimentoDoProduto', () => {
  const produto = (p: Record<string, unknown>) => ({ status: 1, product: p })
  const base = { product_name: 'Iogurte Grego', brands: 'Pingo Doce', nutriments: { 'energy-kcal_100g': 98, proteins_100g: 3.3 }, serving_quantity: 125 }

  it('converte os valores por 100 g', () => {
    expect(alimentoDoProduto(produto(base), '5601009969135')).toEqual({
      id: 'off-5601009969135',
      nome: 'Iogurte Grego (Pingo Doce)',
      kcal: 98,
      prot: 3.3,
      porcao: 125,
    })
  })

  it('sem kcal usa os kJ (÷ 4,184)', () => {
    const a = alimentoDoProduto(produto({ ...base, nutriments: { 'energy-kj_100g': 406, proteins_100g: 3.3 } }), '5601009969135')
    expect(a?.kcal).toBe(97)
  })

  it('aceita números escritos como texto', () => {
    const a = alimentoDoProduto(produto({ ...base, nutriments: { 'energy-kcal_100g': '98', proteins_100g: '3.3' } }), '5601009969135')
    expect(a).toMatchObject({ kcal: 98, prot: 3.3 })
  })

  it('porção em falta ou absurda vale 100 g', () => {
    expect(alimentoDoProduto(produto({ ...base, serving_quantity: undefined }), '5601009969135')?.porcao).toBe(100)
    expect(alimentoDoProduto(produto({ ...base, serving_quantity: 99999 }), '5601009969135')?.porcao).toBe(100)
  })

  it('o nome nunca passa dos 80 caracteres (o limite da base de dados)', () => {
    expect(alimentoDoProduto(produto({ ...base, product_name: 'x'.repeat(200) }), '5601009969135')?.nome).toHaveLength(80)
  })

  it.each([
    ['produto não encontrado', { status: 0 }],
    ['sem valores nutricionais', produto({ ...base, nutriments: {} })],
    ['sem proteína', produto({ ...base, nutriments: { 'energy-kcal_100g': 98 } })],
    ['sem energia', produto({ ...base, nutriments: { proteins_100g: 3 } })],
    ['calorias absurdas', produto({ ...base, nutriments: { 'energy-kcal_100g': 5000, proteins_100g: 3 } })],
    ['proteína acima de 100 g', produto({ ...base, nutriments: { 'energy-kcal_100g': 98, proteins_100g: 300 } })],
    ['valores negativos', produto({ ...base, nutriments: { 'energy-kcal_100g': -5, proteins_100g: 3 } })],
    ['sem nome', produto({ ...base, product_name: '  ' })],
    ['resposta que não é objeto', 'x'],
  ])('devolve null: %s', (_n, entrada) => {
    expect(alimentoDoProduto(entrada, '5601009969135')).toBeNull()
  })
})

describe('cliente do Open Food Facts', () => {
  it('procurar: filtra por Portugal, limpa o texto e converte', async () => {
    const pedir = vi.fn(async () => resposta({ hits: [{ code: '5601009969135', product_name: 'Iogurte Grego' }] }))
    const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch })
    const r = await off.procurar('iogurte "grego"')
    expect(r).toEqual({ ok: true, valor: [{ codigo: '5601009969135', nome: 'Iogurte Grego' }] })
    const url = decodeURIComponent((pedir.mock.calls[0] as unknown as [string])[0])
    expect(url).toContain('https://search.openfoodfacts.org/search?q=iogurte grego countries:"en:portugal"')
    expect(url).toContain('fields=code,product_name,brands')
  })

  it('texto vazio (ou só símbolos) não faz nenhum pedido', async () => {
    const pedir = vi.fn()
    const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch })
    expect(await off.procurar('   ')).toEqual({ ok: true, valor: [] })
    expect(await off.procurar('"():')).toEqual({ ok: true, valor: [] })
    expect(pedir).not.toHaveBeenCalled()
  })

  it('carregar: vai buscar o produto pelo código e converte', async () => {
    const pedir = vi.fn(async () =>
      resposta({ status: 1, product: { product_name: 'Iogurte', nutriments: { 'energy-kcal_100g': 60, proteins_100g: 4 } } }),
    )
    const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch })
    const r = await off.carregar('5601009969135')
    expect(r).toEqual({ ok: true, valor: { id: 'off-5601009969135', nome: 'Iogurte', kcal: 60, prot: 4, porcao: 100 } })
    expect((pedir.mock.calls[0] as unknown as [string])[0]).toContain('/api/v2/product/5601009969135.json?fields=')
  })

  it('carregar: um código que não é de barras nem chega a sair (nada de caminhos estranhos no endereço)', async () => {
    const pedir = vi.fn()
    const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch })
    expect((await off.carregar('../../admin')).ok).toBe(false)
    expect((await off.carregar('12')).ok).toBe(false)
    expect(pedir).not.toHaveBeenCalled()
  })

  it('carregar: produto sem valores completos pede para escrever à mão', async () => {
    const off = criarOpenFoodFacts({ pedir: (async () => resposta({ status: 1, product: { product_name: 'x', nutriments: {} } })) as unknown as typeof fetch })
    expect(await off.carregar('5601009969135')).toEqual({
      ok: false,
      erro: 'Este produto não tem valores nutricionais completos. Escreve os valores à mão.',
    })
  })

  it('carregar: um código que o Open Food Facts não conhece tem a sua própria mensagem', async () => {
    const off = criarOpenFoodFacts({ pedir: (async () => resposta({ status: 0, status_verbose: 'no code or invalid code' })) as unknown as typeof fetch })
    expect(await off.carregar('0000000000000')).toEqual({ ok: false, erro: 'Não encontrámos este código no Open Food Facts. Escreve os valores à mão.' })
  })

  it.each([
    ['429', () => resposta({}, 429), 'ocupado'],
    ['503', () => resposta({}, 503), 'ocupado'],
    ['500', () => resposta({}, 500), 'não respondeu como esperado'],
  ])('estado %s vira uma mensagem em português', async (_n, fabricar, parte) => {
    const off = criarOpenFoodFacts({ pedir: (async () => fabricar()) as unknown as typeof fetch })
    const r = await off.procurar('iogurte')
    expect(!r.ok && r.erro).toContain(parte)
  })

  it('falha de rede e resposta que não é JSON viram mensagens em português', async () => {
    const semRede = criarOpenFoodFacts({ pedir: (async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch })
    expect(await semRede.procurar('iogurte')).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })

    const semJson = criarOpenFoodFacts({ pedir: (async () => ({ ok: true, status: 200, json: async () => { throw new Error('x') } })) as unknown as typeof fetch })
    expect((await semJson.procurar('iogurte')).ok).toBe(false)
  })

  it('o limitador trava ao fim de 8 pesquisas por minuto e volta a deixar passar depois', async () => {
    let agora = 0
    const pedir = vi.fn(async () => resposta({ hits: [] }))
    const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch, agora: () => agora })
    for (let i = 0; i < 8; i++) expect((await off.procurar('iogurte')).ok).toBe(true)
    const nona = await off.procurar('iogurte')
    expect(!nona.ok && nona.erro).toContain('muitas pesquisas')
    expect(pedir).toHaveBeenCalledTimes(8)

    agora = 61_000
    expect((await off.procurar('iogurte')).ok).toBe(true)
  })

  it('as leituras de produto têm o seu próprio limite (12 por minuto)', async () => {
    const off = criarOpenFoodFacts({ pedir: (async () => resposta({ status: 0 })) as unknown as typeof fetch, agora: () => 0 })
    for (let i = 0; i < 12; i++) await off.carregar('5601009969135')
    const r = await off.carregar('5601009969135')
    expect(!r.ok && r.erro).toContain('muitas pesquisas')
    expect((await off.procurar('iogurte')).ok).toBe(true) // a pesquisa não foi afetada
  })

  it('um pedido que demora demais é cancelado ao fim de 10 s', async () => {
    vi.useFakeTimers()
    try {
      const pedir = vi.fn((_url: string, opcoes?: RequestInit) =>
        new Promise<Response>((_res, rej) => opcoes?.signal?.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError')))),
      )
      const off = criarOpenFoodFacts({ pedir: pedir as unknown as typeof fetch })
      const promessa = off.procurar('iogurte')
      await vi.advanceTimersByTimeAsync(10_001)
      expect(await promessa).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    } finally {
      vi.useRealTimers()
    }
  })
})
