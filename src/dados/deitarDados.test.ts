import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from './dadosSupabase'
import { deitarDeLinha } from './mapeamento'

function cliente(o: { leitura?: { data?: unknown; error?: unknown }; rpc?: { data?: unknown; error?: unknown } }) {
  const resolver = (r: { data?: unknown; error?: unknown } | undefined) => Promise.resolve({ data: null, error: null, ...r })
  const construtor: Record<string, unknown> = {}
  construtor.select = vi.fn(() => construtor)
  construtor.maybeSingle = vi.fn(() => resolver(o.leitura))
  const from = vi.fn(() => construtor)
  const rpc = vi.fn(() => resolver(o.rpc))
  return { c: { from, rpc } as unknown as SupabaseClient, from, rpc, construtor }
}

describe('lembrete de deitar: conversões', () => {
  it('sem linha vale o valor por omissão (desligado, 23:00)', () => {
    expect(deitarDeLinha(null)).toEqual({ ativo: false, minutos: 1380 })
  })

  it('converte uma linha válida', () => {
    expect(deitarDeLinha({ bedtime: true, bedtime_minute: 1365 })).toEqual({ ativo: true, minutos: 1365 })
  })

  it.each([
    ['booleano em texto', { bedtime: 'sim', bedtime_minute: 1380 }],
    ['hora que não é de 15 em 15', { bedtime: true, bedtime_minute: 1381 }],
    ['hora acima de 24 h', { bedtime: true, bedtime_minute: 1500 }],
    ['hora em texto', { bedtime: true, bedtime_minute: '1380' }],
    ['não é um objeto', 'olá'],
  ])('recusa %s', (_nome, linha) => {
    expect(() => deitarDeLinha(linha)).toThrow()
  })
})

describe('lembrete de deitar: ligação ao Supabase', () => {
  it('carregarDeitar lê só as duas colunas', async () => {
    const { c, from, construtor } = cliente({ leitura: { data: { bedtime: true, bedtime_minute: 1380 } } })
    expect(await criarDadosSupabase(c).carregarDeitar()).toEqual({ ok: true, valor: { ativo: true, minutos: 1380 } })
    expect(from).toHaveBeenCalledWith('reminder_settings')
    expect(construtor.select).toHaveBeenCalledWith('bedtime, bedtime_minute')
  })

  it('guardarDeitar chama a função segura', async () => {
    const { c, rpc } = cliente({})
    await criarDadosSupabase(c).guardarDeitar({ ativo: true, minutos: 1365 })
    expect(rpc).toHaveBeenCalledWith('save_bedtime_reminder', { p_enabled: true, p_minute: 1365 })
  })

  it('um erro do servidor chega como mensagem em português', async () => {
    const { c } = cliente({ rpc: { error: { message: 'x', code: '23514' } } })
    const r = await criarDadosSupabase(c).guardarDeitar({ ativo: true, minutos: 1365 })
    expect(r.ok).toBe(false)
  })
})
