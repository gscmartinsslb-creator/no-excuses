import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from './dadosSupabase'
import { desafiosDeResposta, respostaAoPedidoDeTexto, socialDeResposta } from './mapeamento'

function cliente(rpcResposta: { data?: unknown; error?: unknown }) {
  const rpc = vi.fn(() => Promise.resolve({ data: null, error: null, ...rpcResposta }))
  return { c: { rpc } as unknown as SupabaseClient, rpc }
}

const amigo = { id: 'f1', name: 'Bruno', week_days: 2, month_days: 5, week_goal: 3 }
const social = { consent: true, code: 'ABCD2345', friends: [amigo], received: [{ id: 'f2', name: 'Carla' }], sent: [] }

describe('conversões de amigos e desafios', () => {
  it('sem consentimento só diz isso', () => {
    expect(socialDeResposta({ consent: false })).toEqual({ consentimento: false })
  })

  it('com consentimento converte código, amigos e pedidos', () => {
    expect(socialDeResposta(social)).toEqual({
      consentimento: true,
      codigo: 'ABCD2345',
      amigos: [{ id: 'f1', nome: 'Bruno', diasNaSemana: 2, diasNoMes: 5, metaSemanal: 3 }],
      recebidos: [{ id: 'f2', nome: 'Carla' }],
      enviados: [],
    })
  })

  it('a meta pode faltar (amigo sem plano)', () => {
    const r = socialDeResposta({ ...social, friends: [{ ...amigo, week_goal: null }] })
    expect(r.consentimento && r.amigos[0]?.metaSemanal).toBeNull()
  })

  it('recusa respostas estranhas', () => {
    expect(() => socialDeResposta(null)).toThrow()
    expect(() => socialDeResposta({ consent: 'sim' })).toThrow()
    expect(() => socialDeResposta({ ...social, friends: [{ ...amigo, week_days: 'dois' }] })).toThrow()
    expect(() => socialDeResposta({ ...social, code: 7 })).toThrow()
  })

  it('só aceita as respostas conhecidas ao pedido de amizade', () => {
    expect(respostaAoPedidoDeTexto('enviado')).toBe('enviado')
    expect(respostaAoPedidoDeTexto('muitas-tentativas')).toBe('muitas-tentativas')
    expect(() => respostaAoPedidoDeTexto('talvez')).toThrow()
    expect(() => respostaAoPedidoDeTexto(1)).toThrow()
  })

  it('desafios: converte estado, datas e classificação', () => {
    const d = {
      id: 'd1',
      name: 'Dezembro',
      start: '2026-12-01',
      end: '2026-12-31',
      mine: true,
      status: 'joined',
      owner_name: 'Ana',
      members: [{ name: 'Ana', me: true, days: 3 }],
    }
    expect(desafiosDeResposta([d])).toEqual([
      {
        id: 'd1',
        nome: 'Dezembro',
        inicio: '2026-12-01',
        fim: '2026-12-31',
        meu: true,
        estado: 'dentro',
        criador: 'Ana',
        membros: [{ nome: 'Ana', eu: true, dias: 3 }],
      },
    ])
    expect(desafiosDeResposta([{ ...d, status: 'invited', members: [] }])[0]?.estado).toBe('convidado')
    expect(() => desafiosDeResposta([{ ...d, status: 'talvez' }])).toThrow()
    expect(() => desafiosDeResposta([{ ...d, start: 'ontem' }])).toThrow()
    expect(() => desafiosDeResposta([{ ...d, members: [{ name: 'x', me: 'sim', days: 1 }] }])).toThrow()
    expect(() => desafiosDeResposta({})).toThrow()
  })
})

describe('ligação ao Supabase (amigos)', () => {
  it('carregarSocial chama my_social', async () => {
    const { c, rpc } = cliente({ data: social })
    const r = await criarDadosSupabase(c).carregarSocial()
    expect(rpc).toHaveBeenCalledWith('my_social')
    expect(r.ok && r.valor.consentimento).toBe(true)
  })

  it('pedirAmizade envia o código a request_friend', async () => {
    const { c, rpc } = cliente({ data: 'enviado' })
    const r = await criarDadosSupabase(c).pedirAmizade('abcd2345')
    expect(rpc).toHaveBeenCalledWith('request_friend', { p_code: 'abcd2345' })
    expect(r).toEqual({ ok: true, valor: 'enviado' })
  })

  it('criarDesafio envia nome, datas e amigos', async () => {
    const { c, rpc } = cliente({ data: 'id' })
    await criarDadosSupabase(c).criarDesafio({ nome: 'X', inicio: '2026-12-03', fim: '2026-12-31', amigosIds: ['f1'] })
    expect(rpc).toHaveBeenCalledWith('create_challenge', { p_name: 'X', p_start: '2026-12-03', p_end: '2026-12-31', p_friend_ids: ['f1'] })
  })

  it('as ações usam as funções certas e devolvem se algo mudou', async () => {
    const { c, rpc } = cliente({ data: true })
    const d = criarDadosSupabase(c)
    expect(await d.responderPedidoDeAmizade('f2', true)).toEqual({ ok: true, valor: true })
    expect(rpc).toHaveBeenLastCalledWith('respond_friend_request', { p_id: 'f2', p_accept: true })
    await d.removerAmigo('f1')
    expect(rpc).toHaveBeenLastCalledWith('remove_friend', { p_id: 'f1' })
    await d.responderDesafio('d1', false)
    expect(rpc).toHaveBeenLastCalledWith('respond_challenge', { p_id: 'd1', p_accept: false })
    await d.sairDoDesafio('d1')
    expect(rpc).toHaveBeenLastCalledWith('leave_challenge', { p_id: 'd1' })
    await d.darConsentimentoSocial()
    expect(rpc).toHaveBeenLastCalledWith('give_social_consent')
    await d.retirarSocial()
    expect(rpc).toHaveBeenLastCalledWith('withdraw_social')
  })

  it('mudarCodigoDeAmigo devolve o código novo e recusa outra coisa', async () => {
    expect(await criarDadosSupabase(cliente({ data: 'WXYZ6789' }).c).mudarCodigoDeAmigo()).toEqual({ ok: true, valor: 'WXYZ6789' })
    expect((await criarDadosSupabase(cliente({ data: 5 }).c).mudarCodigoDeAmigo()).ok).toBe(false)
  })

  it('um erro do servidor vira mensagem em português', async () => {
    const { c } = cliente({ error: { message: 'x', code: '42501' } })
    const r = await criarDadosSupabase(c).carregarSocial()
    expect(r.ok).toBe(false)
  })
})
