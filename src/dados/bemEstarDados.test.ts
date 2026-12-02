import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from './dadosSupabase'
import { acessoDeResposta, corpoDeLinhas, diarioDeLinhas, sonoDeLinhas } from './mapeamento'

type Resposta = { data?: unknown; error?: unknown }

function cliente(o: { leitura?: Resposta; rpc?: Resposta }) {
  const resolver = (r: Resposta | undefined) => Promise.resolve({ data: null, error: null, ...r })
  const construtor: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order', 'limit']) construtor[m] = vi.fn(() => construtor)
  construtor.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => resolver(o.leitura).then(res, rej)
  const from = vi.fn(() => construtor)
  const rpc = vi.fn(() => resolver(o.rpc))
  return { c: { from, rpc } as unknown as SupabaseClient, from, rpc, construtor }
}

const acesso = { trial_ends_at: '2026-12-08T10:00:00+00:00', paywall_active: false, has_access: true, wellbeing_consent: true }

describe('conversões do bem-estar', () => {
  it('acesso: converte e recusa respostas estranhas', () => {
    expect(acessoDeResposta(acesso)).toEqual({
      testeAte: '2026-12-08T10:00:00+00:00',
      paywallAtivo: false,
      temAcesso: true,
      consentimento: true,
    })
    expect(() => acessoDeResposta({ ...acesso, has_access: 'sim' })).toThrow()
    expect(() => acessoDeResposta({ ...acesso, trial_ends_at: 'ontem' })).toThrow()
    expect(() => acessoDeResposta(null)).toThrow()
  })

  it('sono: corta os segundos das horas e valida a qualidade', () => {
    const linha = { sleep_date: '2026-12-02', bedtime: '23:00:00', wake_time: '07:30:00', minutes: 510, quality: 4 }
    expect(sonoDeLinhas([linha])).toEqual([{ data: '2026-12-02', deitou: '23:00', acordou: '07:30', minutos: 510, qualidade: 4 }])
    expect(() => sonoDeLinhas([{ ...linha, quality: 7 }])).toThrow()
    expect(() => sonoDeLinhas([{ ...linha, bedtime: 'tarde' }])).toThrow()
    expect(() => sonoDeLinhas([{ ...linha, sleep_date: 'hoje' }])).toThrow()
  })

  it('corpo: o peso pode vir como texto do Postgres e a cintura pode faltar', () => {
    expect(corpoDeLinhas([{ log_date: '2026-12-02', weight_kg: '78.4', waist_cm: null }])).toEqual([
      { data: '2026-12-02', pesoKg: 78.4, cinturaCm: null },
    ])
    expect(corpoDeLinhas([{ log_date: '2026-12-02', weight_kg: 78, waist_cm: '85.5' }])[0]?.cinturaCm).toBe(85.5)
    expect(() => corpoDeLinhas([{ log_date: '2026-12-02', weight_kg: 'muito' }])).toThrow()
  })

  it('diário: nota vazia vira null', () => {
    expect(diarioDeLinhas([{ log_date: '2026-12-02', energy: 4, mood: 3, note: '' }])).toEqual([
      { data: '2026-12-02', energia: 4, humor: 3, nota: null },
    ])
    expect(() => diarioDeLinhas([{ log_date: '2026-12-02', energy: 0, mood: 3, note: null }])).toThrow()
  })
})

describe('ligação ao Supabase (bem-estar)', () => {
  it('carregarAcesso chama my_access', async () => {
    const { c, rpc } = cliente({ rpc: { data: acesso } })
    const r = await criarDadosSupabase(c).carregarAcesso()
    expect(rpc).toHaveBeenCalledWith('my_access')
    expect(r).toEqual({ ok: true, valor: expect.objectContaining({ temAcesso: true }) })
  })

  it('carregarSono lê só os mais recentes, por data', async () => {
    const { c, from, construtor } = cliente({ leitura: { data: [] } })
    await criarDadosSupabase(c).carregarSono()
    expect(from).toHaveBeenCalledWith('sleep_logs')
    expect(construtor.order).toHaveBeenCalledWith('sleep_date', { ascending: false })
    expect(construtor.limit).toHaveBeenCalledWith(60)
  })

  it('guardarSono, guardarCorpo e guardarDiario enviam os parâmetros certos', async () => {
    const { c, rpc } = cliente({})
    const dados = criarDadosSupabase(c)
    await dados.guardarSono('2026-12-02', { deitou: '23:00', acordou: '07:00', qualidade: 4 })
    await dados.guardarCorpo('2026-12-02', { pesoKg: 78.4, cinturaCm: null })
    await dados.guardarDiario('2026-12-02', { energia: 4, humor: 3, nota: null })
    expect(rpc).toHaveBeenNthCalledWith(1, 'save_sleep', { p_date: '2026-12-02', p_bed: '23:00', p_wake: '07:00', p_quality: 4 })
    expect(rpc).toHaveBeenNthCalledWith(2, 'save_body', { p_date: '2026-12-02', p_weight: 78.4, p_waist: null })
    expect(rpc).toHaveBeenNthCalledWith(3, 'save_journal', { p_date: '2026-12-02', p_energy: 4, p_mood: 3, p_note: null })
  })

  it('apagarEntradaBemEstar devolve se algo foi apagado', async () => {
    const { c, rpc } = cliente({ rpc: { data: true } })
    const r = await criarDadosSupabase(c).apagarEntradaBemEstar('diario', '2026-12-02')
    expect(rpc).toHaveBeenCalledWith('delete_wellbeing_entry', { p_kind: 'diario', p_date: '2026-12-02' })
    expect(r).toEqual({ ok: true, valor: true })
  })

  it('um erro do servidor chega como mensagem em português, sem detalhes internos', async () => {
    const { c } = cliente({ rpc: { error: { message: 'O teste grátis terminou', code: '42501' } } })
    const r = await criarDadosSupabase(c).guardarSono('2026-12-02', { deitou: '23:00', acordou: '07:00', qualidade: 4 })
    expect(r.ok).toBe(false)
  })
})
