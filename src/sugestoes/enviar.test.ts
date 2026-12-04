import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from '../dados/dadosSupabase'

const SUGESTAO = { tipo: 'sugestao' as const, texto: 'Gostava de um modo escuro mais escuro.', contexto: { userAgent: 'x', versao: 'v', largura: 390 } }

function cliente(resposta: { data?: unknown; error?: unknown }) {
  const rpc = vi.fn(async () => ({ data: null, error: null, ...resposta }))
  return { rpc, dados: criarDadosSupabase({ rpc } as unknown as SupabaseClient) }
}

describe('enviarSugestao', () => {
  it('guarda na base de dados com a função send_feedback (tipo, texto e contexto)', async () => {
    const { rpc, dados } = cliente({})
    expect(await dados.enviarSugestao(SUGESTAO)).toEqual({ ok: true, valor: null })
    expect(rpc).toHaveBeenCalledWith('send_feedback', {
      p_kind: 'sugestao',
      p_body: 'Gostava de um modo escuro mais escuro.',
      p_context: { userAgent: 'x', versao: 'v', largura: 390 },
    })
  })

  it('mostra a mensagem do limite que a base de dados deu', async () => {
    const limite = 'Já enviaste 5 mensagens nas últimas 24 horas. Tenta mais tarde.'
    const { dados } = cliente({ error: { code: '54000', message: limite } })
    expect(await dados.enviarSugestao(SUGESTAO)).toEqual({ ok: false, erro: limite })
  })

  it('outros erros não mostram detalhes internos', async () => {
    const { dados } = cliente({ error: { code: '42501', message: 'permission denied for function send_feedback' } })
    const r = await dados.enviarSugestao(SUGESTAO)
    expect(r.ok ? '' : r.erro).toBe('Algo correu mal. Tenta outra vez dentro de instantes.')
  })

  it('sem ligação diz que não há ligação', async () => {
    const { dados } = cliente({ error: { message: 'TypeError: Failed to fetch' } })
    const r = await dados.enviarSugestao(SUGESTAO)
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.erro).toMatch(/ligação|internet/i)
  })
})
