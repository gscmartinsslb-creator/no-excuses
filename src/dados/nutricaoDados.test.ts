import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from './dadosSupabase'
import { baseDasMetasDeLinha, comidaDeLinhas, comidaParaRpc, metasDeLinha } from './mapeamento'

type Resposta = { data?: unknown; error?: unknown }

/** Um cliente falso: qualquer tabela devolve `leitura`; qualquer função devolve `rpc`. */
function cliente(o: { leitura?: Resposta | Error; rpc?: Resposta | Error }) {
  const resolver = (r: Resposta | Error | undefined) =>
    r instanceof Error ? Promise.reject(r) : Promise.resolve({ data: null, error: null, ...r })
  const construtor: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order']) construtor[m] = vi.fn(() => construtor)
  construtor.maybeSingle = vi.fn(() => resolver(o.leitura))
  construtor.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => resolver(o.leitura).then(res, rej)
  const from = vi.fn(() => construtor)
  const rpc = vi.fn(() => resolver(o.rpc))
  return { c: { from, rpc } as unknown as SupabaseClient, from, rpc, construtor }
}

const linhaComida = {
  id: 'abc',
  log_date: '2026-12-01',
  meal: 'almoco',
  name: 'Frango',
  grams: '150.0',
  calories: 248,
  protein_g: '46.5',
}

describe('conversões da nutrição', () => {
  it('baseDasMetasDeLinha: sem perfil, sem nada', () => {
    expect(baseDasMetasDeLinha(null)).toEqual({ objetivo: null, corpo: null })
  })

  it('baseDasMetasDeLinha: com corpo completo converte (o peso vem como texto do Postgres)', () => {
    expect(
      baseDasMetasDeLinha({ goal: 'musculo', age: 30, height_cm: 180, weight_kg: '80.5', sex: 'masculino' }),
    ).toEqual({ objetivo: 'musculo', corpo: { idade: 30, alturaCm: 180, pesoKg: 80.5, sexo: 'masculino' } })
  })

  it('baseDasMetasDeLinha: sem os 4 campos do corpo, não há corpo (nunca meio-preenchido)', () => {
    expect(baseDasMetasDeLinha({ goal: 'saude', age: 30, height_cm: null, weight_kg: null, sex: null })).toEqual({
      objetivo: 'saude',
      corpo: null,
    })
  })

  it.each([
    ['objetivo desconhecido', { goal: 'voar', age: null }],
    ['sexo desconhecido', { goal: 'saude', age: 30, height_cm: 180, weight_kg: 80, sex: 'x' }],
    ['idade que não é número', { goal: 'saude', age: 'trinta', height_cm: 180, weight_kg: 80, sex: 'feminino' }],
    ['perfil que não é objeto', 'olá'],
  ])('baseDasMetasDeLinha recusa %s', (_n, linha) => {
    expect(() => baseDasMetasDeLinha(linha)).toThrow()
  })

  it('metasDeLinha: sem linha = sem metas; com linha converte', () => {
    expect(metasDeLinha(null)).toBeNull()
    expect(metasDeLinha({ calories: 2500, protein_g: 160 })).toEqual({ calorias: 2500, proteinaG: 160 })
    expect(() => metasDeLinha({ calories: '2500', protein_g: 160 })).toThrow()
  })

  it('comidaDeLinhas converte e aceita gramas em branco', () => {
    expect(comidaDeLinhas([linhaComida, { ...linhaComida, id: 'b', grams: null }])).toEqual([
      { id: 'abc', data: '2026-12-01', refeicao: 'almoco', nome: 'Frango', gramas: 150, calorias: 248, proteinaG: 46.5 },
      { id: 'b', data: '2026-12-01', refeicao: 'almoco', nome: 'Frango', gramas: null, calorias: 248, proteinaG: 46.5 },
    ])
  })

  it.each([
    ['refeição desconhecida', { ...linhaComida, meal: 'ceia' }],
    ['data inválida', { ...linhaComida, log_date: 'hoje' }],
    ['calorias em texto', { ...linhaComida, calories: '248' }],
    ['linha que não é objeto', 'x'],
  ])('comidaDeLinhas recusa %s', (_n, linha) => {
    expect(() => comidaDeLinhas([linha])).toThrow()
  })

  it('comidaParaRpc usa os nomes dos parâmetros da função da base de dados', () => {
    expect(
      comidaParaRpc('2026-12-01', { refeicao: 'jantar', nome: 'Ovo', gramas: null, calorias: 78, proteinaG: 6.5 }),
    ).toEqual({ p_date: '2026-12-01', p_meal: 'jantar', p_name: 'Ovo', p_grams: null, p_calories: 78, p_protein: 6.5 })
  })
})

describe('dados da nutrição no Supabase', () => {
  const rede = new TypeError('Failed to fetch')
  const semRede = { ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }

  it('carregarBaseDasMetas lê só as colunas necessárias do perfil', async () => {
    const { c, from, construtor } = cliente({ leitura: { data: { goal: 'forca', age: null } } })
    const r = await criarDadosSupabase(c).carregarBaseDasMetas()
    expect(from).toHaveBeenCalledWith('profiles')
    expect(construtor.select).toHaveBeenCalledWith('goal, age, height_cm, weight_kg, sex')
    expect(r).toEqual({ ok: true, valor: { objetivo: 'forca', corpo: null } })
  })

  it('carregarMetas devolve null se ainda não há metas', async () => {
    const { c, from } = cliente({ leitura: { data: null } })
    expect(await criarDadosSupabase(c).carregarMetas()).toEqual({ ok: true, valor: null })
    expect(from).toHaveBeenCalledWith('nutrition_goals')
  })

  it('guardarMetas chama a função segura', async () => {
    const { c, rpc } = cliente({ rpc: { data: null } })
    expect(await criarDadosSupabase(c).guardarMetas({ calorias: 2500, proteinaG: 160 })).toEqual({ ok: true, valor: null })
    expect(rpc).toHaveBeenCalledWith('save_nutrition_goals', { p_calories: 2500, p_protein: 160 })
  })

  it('carregarComida filtra pelo dia e mantém a ordem de registo', async () => {
    const { c, from, construtor } = cliente({ leitura: { data: [linhaComida] } })
    const r = await criarDadosSupabase(c).carregarComida('2026-12-01')
    expect(from).toHaveBeenCalledWith('food_logs')
    expect(construtor.eq).toHaveBeenCalledWith('log_date', '2026-12-01')
    expect(construtor.order).toHaveBeenCalledWith('created_at', { ascending: true })
    expect(r.ok && r.valor).toHaveLength(1)
  })

  it('adicionarComida e apagarComida chamam as funções seguras', async () => {
    const add = cliente({ rpc: { data: 'um-uuid' } })
    await criarDadosSupabase(add.c).adicionarComida('2026-12-01', {
      refeicao: 'almoco', nome: 'Arroz', gramas: 150, calorias: 195, proteinaG: 4,
    })
    expect(add.rpc).toHaveBeenCalledWith('add_food_log', expect.objectContaining({ p_meal: 'almoco', p_calories: 195 }))

    const del = cliente({ rpc: { data: true } })
    expect(await criarDadosSupabase(del.c).apagarComida('abc')).toEqual({ ok: true, valor: true })
    expect(del.rpc).toHaveBeenCalledWith('delete_food_log', { p_id: 'abc' })
    const nada = cliente({ rpc: { data: false } })
    expect(await criarDadosSupabase(nada.c).apagarComida('abc')).toEqual({ ok: true, valor: false })
  })

  it('o limite de 60 alimentos por dia chega ao ecrã tal como o servidor o diz', async () => {
    const { c } = cliente({ rpc: { error: { code: '54000', message: 'Atingiste o limite de 60 alimentos por dia' } } })
    const r = await criarDadosSupabase(c).adicionarComida('2026-12-01', {
      refeicao: 'outros', nome: 'x', gramas: null, calorias: 1, proteinaG: 0,
    })
    expect(r).toEqual({ ok: false, erro: 'Atingiste o limite de 60 alimentos por dia' })
  })

  it.each([
    ['carregarBaseDasMetas', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarBaseDasMetas()],
    ['carregarMetas', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarMetas()],
    ['carregarComida', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarComida('2026-12-01')],
  ])('%s: falha de rede vira mensagem em português', async (_n, executar) => {
    expect(await executar(criarDadosSupabase(cliente({ leitura: rede }).c))).toEqual(semRede)
  })

  it.each([
    ['guardarMetas', (d: ReturnType<typeof criarDadosSupabase>) => d.guardarMetas({ calorias: 2000, proteinaG: 100 })],
    ['apagarComida', (d: ReturnType<typeof criarDadosSupabase>) => d.apagarComida('abc')],
    [
      'adicionarComida',
      (d: ReturnType<typeof criarDadosSupabase>) =>
        d.adicionarComida('2026-12-01', { refeicao: 'outros', nome: 'x', gramas: null, calorias: 1, proteinaG: 0 }),
    ],
  ])('%s: falha de rede vira mensagem em português', async (_n, executar) => {
    expect(await executar(criarDadosSupabase(cliente({ rpc: rede }).c))).toEqual(semRede)
  })

  it('uma resposta estranha do servidor vira erro, nunca comida inventada', async () => {
    const { c } = cliente({ leitura: { data: [{ ...linhaComida, meal: 'ceia' }] } })
    expect((await criarDadosSupabase(c).carregarComida('2026-12-01')).ok).toBe(false)
  })
})
