import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from '../dados/dadosSupabase'

const SUGESTAO = { tipo: 'sugestao' as const, texto: 'Gostava de um modo escuro mais escuro.', contexto: { userAgent: 'x', versao: 'v', largura: 390 } }

function cliente(resposta: { data?: unknown; error?: unknown }) {
  const invoke = vi.fn(async () => ({ data: null, error: null, ...resposta }))
  return { invoke, dados: criarDadosSupabase({ functions: { invoke } } as unknown as SupabaseClient) }
}

describe('enviarSugestao', () => {
  it('chama a função «sugestoes» com o que a pessoa escreveu', async () => {
    const { invoke, dados } = cliente({ data: { ok: true } })
    expect(await dados.enviarSugestao(SUGESTAO)).toEqual({ ok: true, valor: null })
    expect(invoke).toHaveBeenCalledWith('sugestoes', { body: SUGESTAO })
  })

  it('mostra a mensagem que o servidor deu (ex.: limite do dia)', async () => {
    const erro = new FunctionsHttpError(new Response(JSON.stringify({ erro: 'Já enviaste 5 mensagens hoje. Tenta amanhã.' }), { status: 429 }))
    const { dados } = cliente({ error: erro })
    expect(await dados.enviarSugestao(SUGESTAO)).toEqual({ ok: false, erro: 'Já enviaste 5 mensagens hoje. Tenta amanhã.' })
  })

  it('sem ligação diz que não há ligação', async () => {
    const { dados } = cliente({ error: new FunctionsFetchError(new Error('rede')) })
    const r = await dados.enviarSugestao(SUGESTAO)
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.erro).toMatch(/ligação|internet/i)
  })
})
