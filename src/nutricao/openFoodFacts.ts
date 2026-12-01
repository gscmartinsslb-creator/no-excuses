import type { Alimento } from './alimentos'

/*
 * Pesquisa no Open Food Facts (dados abertos, licença ODbL: é preciso mostrar a atribuição).
 * Limites deles: ~10 pesquisas por minuto. Por isso a pesquisa só corre quando a pessoa carrega no botão
 * (nunca a cada letra) e há um limitador aqui, com margem. Os valores nutricionais não vêm na pesquisa:
 * vêm numa segunda chamada, quando a pessoa escolhe o produto.
 */

const URL_PESQUISA = 'https://search.openfoodfacts.org/search'
const URL_PRODUTO = 'https://world.openfoodfacts.org/api/v2/product'
const TEMPO_LIMITE_MS = 10_000
const MAX_RESULTADOS = 8

export type ProdutoEncontrado = { codigo: string; nome: string }
export type ResultadoOff<T> = { ok: true; valor: T } | { ok: false; erro: string }

const ERRO_REDE = 'Sem ligação à internet. Tenta outra vez.'
const ERRO_OCUPADO = 'O Open Food Facts está ocupado. Tenta outra vez daqui a um minuto.'
const ERRO_GERAL = 'O Open Food Facts não respondeu como esperado. Tenta outra vez ou escreve os valores à mão.'
const ERRO_LIMITE = 'Fizeste muitas pesquisas seguidas. Espera um minuto e tenta outra vez.'
const ERRO_NAO_ENCONTRADO = 'Não encontrámos este código no Open Food Facts. Escreve os valores à mão.'
const ERRO_SEM_VALORES = 'Este produto não tem valores nutricionais completos. Escreve os valores à mão.'

const CODIGO_DE_BARRAS = /^\d{8,14}$/

/** Deixa só letras, números e espaços: o que se escreve nunca altera a forma como a pesquisa é feita. */
export function limparTexto(texto: string): string {
  return texto
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}

/** "xx:pingo-doce" -> "pingo doce" */
function limparMarca(marca: string): string {
  return marca
    .replace(/^[a-z]{2}:/, '')
    .replace(/-/g, ' ')
    .trim()
}

const eObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const textoNaoVazio = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const umaCasa = (n: number) => Math.round(n * 10) / 10

/** Os dados vêm de fora (e de voluntários): ignora o que estiver mal em vez de rebentar. */
export function produtosDaPesquisa(resposta: unknown): ProdutoEncontrado[] {
  if (!eObjeto(resposta) || !Array.isArray(resposta.hits)) return []
  const vistos = new Set<string>()
  const lista: ProdutoEncontrado[] = []
  for (const hit of resposta.hits) {
    if (!eObjeto(hit) || typeof hit.code !== 'string' || !CODIGO_DE_BARRAS.test(hit.code)) continue
    if (!textoNaoVazio(hit.product_name) || vistos.has(hit.code)) continue
    vistos.add(hit.code)
    const marca = Array.isArray(hit.brands) && textoNaoVazio(hit.brands[0]) ? limparMarca(hit.brands[0]) : ''
    const nome = hit.product_name.trim().replace(/\s+/g, ' ')
    lista.push({ codigo: hit.code, nome: marca && !nome.toLowerCase().includes(marca.toLowerCase()) ? `${nome} (${marca})` : nome })
    if (lista.length === MAX_RESULTADOS) break
  }
  return lista
}

/** Converte um produto numa linha da tabela de alimentos (valores por 100 g). null = faltam valores. */
export function alimentoDoProduto(resposta: unknown, codigo: string): Alimento | null {
  if (!eObjeto(resposta) || resposta.status !== 1 || !eObjeto(resposta.product)) return null
  const p = resposta.product
  const n = eObjeto(p.nutriments) ? p.nutriments : {}
  const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

  const kcal = numero(n['energy-kcal_100g']) ?? (numero(n['energy-kj_100g']) !== null ? numero(n['energy-kj_100g'])! / 4.184 : null)
  const prot = numero(n.proteins_100g)
  if (kcal === null || prot === null || kcal < 0 || kcal > 900 || prot < 0 || prot > 100) return null
  if (!textoNaoVazio(p.product_name)) return null

  const marca = textoNaoVazio(p.brands) ? limparMarca(p.brands.split(',')[0] ?? '') : ''
  const nome = p.product_name.trim().replace(/\s+/g, ' ')
  const porcao = numero(p.serving_quantity)
  return {
    id: `off-${codigo}`,
    nome: (marca && !nome.toLowerCase().includes(marca.toLowerCase()) ? `${nome} (${marca})` : nome).slice(0, 80),
    kcal: Math.round(kcal),
    prot: umaCasa(prot),
    porcao: porcao !== null && porcao >= 1 && porcao <= 1000 ? Math.round(porcao) : 100,
  }
}

/** Deixa passar `max` pedidos em cada janela de tempo. */
function limitador(max: number, janelaMs: number, agora: () => number) {
  let momentos: number[] = []
  return () => {
    const t = agora()
    momentos = momentos.filter((m) => t - m < janelaMs)
    if (momentos.length >= max) return false
    momentos.push(t)
    return true
  }
}

type Dependencias = { pedir?: typeof fetch; agora?: () => number }

export function criarOpenFoodFacts({ pedir = (...a) => fetch(...a), agora = Date.now }: Dependencias = {}) {
  // Margem de segurança abaixo dos limites deles (10 pesquisas e ~15 leituras por minuto).
  const podePesquisar = limitador(8, 60_000, agora)
  const podeLer = limitador(12, 60_000, agora)

  async function obterJson(url: string): Promise<ResultadoOff<unknown>> {
    const controlo = new AbortController()
    const temporizador = setTimeout(() => controlo.abort(), TEMPO_LIMITE_MS)
    try {
      const r = await pedir(url, { signal: controlo.signal })
      if (r.status === 429 || r.status === 503) return { ok: false, erro: ERRO_OCUPADO }
      if (!r.ok) return { ok: false, erro: ERRO_GERAL }
      try {
        return { ok: true, valor: await r.json() }
      } catch {
        return { ok: false, erro: ERRO_GERAL }
      }
    } catch {
      return { ok: false, erro: ERRO_REDE }
    } finally {
      clearTimeout(temporizador)
    }
  }

  return {
    /** Procura produtos vendidos em Portugal. Texto vazio não faz pedido. */
    async procurar(texto: string): Promise<ResultadoOff<ProdutoEncontrado[]>> {
      const limpo = limparTexto(texto)
      if (limpo === '') return { ok: true, valor: [] }
      if (!podePesquisar()) return { ok: false, erro: ERRO_LIMITE }
      const q = encodeURIComponent(`${limpo} countries:"en:portugal"`)
      const r = await obterJson(`${URL_PESQUISA}?q=${q}&page_size=${MAX_RESULTADOS}&fields=code,product_name,brands`)
      return r.ok ? { ok: true, valor: produtosDaPesquisa(r.valor) } : r
    },

    /** Vai buscar os valores por 100 g de um produto escolhido. */
    async carregar(codigo: string): Promise<ResultadoOff<Alimento>> {
      if (!CODIGO_DE_BARRAS.test(codigo)) return { ok: false, erro: ERRO_GERAL }
      if (!podeLer()) return { ok: false, erro: ERRO_LIMITE }
      const r = await obterJson(`${URL_PRODUTO}/${codigo}.json?fields=product_name,brands,nutriments,serving_quantity`)
      if (!r.ok) return r
      if (eObjeto(r.valor) && r.valor.status === 0) return { ok: false, erro: ERRO_NAO_ENCONTRADO }
      const alimento = alimentoDoProduto(r.valor, codigo)
      return alimento ? { ok: true, valor: alimento } : { ok: false, erro: ERRO_SEM_VALORES }
    },
  }
}

export type OpenFoodFacts = ReturnType<typeof criarOpenFoodFacts>
export const openFoodFacts: OpenFoodFacts = criarOpenFoodFacts()

export const ATRIBUICAO_OFF = '© Open Food Facts contributors'
