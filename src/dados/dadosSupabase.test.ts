import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { BIBLIOTECA } from '../plano/biblioteca'
import { gerarPlano } from '../plano/gerador'
import { criarDadosSupabase } from './dadosSupabase'
import type { RespostasOnboarding } from './tipos'

type Resposta = { data?: unknown; error?: unknown }

function clienteFalso(respostas: { select?: Resposta; rpc?: Resposta | Error }) {
  const construtor = {
    select: vi.fn(() => construtor),
    eq: vi.fn(() => construtor),
    maybeSingle: vi.fn(async () => ({ data: null, error: null, ...respostas.select })),
  }
  const from = vi.fn(() => construtor)
  const rpc = vi.fn(async () => {
    if (respostas.rpc instanceof Error) throw respostas.rpc
    return { data: null, error: null, ...respostas.rpc }
  })
  return { cliente: { from, rpc } as unknown as SupabaseClient, from, rpc, construtor }
}

const respostas: RespostasOnboarding = {
  objetivo: 'musculo',
  nivel: 'intermedio',
  diasPorSemana: 2,
  diasSemana: [2, 4],
  equipamento: 'ginasio',
  duracaoMin: 60,
  corpo: null,
}
const plano = gerarPlano(respostas, BIBLIOTECA)

describe('carregarPerfil', () => {
  it('lê só a linha do próprio perfil e devolve o resumo', async () => {
    const { cliente, from, construtor } = clienteFalso({
      select: { data: { display_name: 'Ana', onboarding_completed_at: null } },
    })
    const resultado = await criarDadosSupabase(cliente).carregarPerfil()
    expect(from).toHaveBeenCalledWith('profiles')
    expect(construtor.select).toHaveBeenCalledWith('display_name, onboarding_completed_at')
    expect(resultado).toEqual({ ok: true, valor: { nome: 'Ana', onboardingConcluido: false } })
  })

  it('traduz erros do servidor', async () => {
    const { cliente } = clienteFalso({ select: { error: { name: 'AuthRetryableFetchError', message: 'x' } } })
    const resultado = await criarDadosSupabase(cliente).carregarPerfil()
    expect(resultado).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
  })

  it('falha com clareza se o perfil não existir', async () => {
    const { cliente } = clienteFalso({ select: { data: null } })
    const resultado = await criarDadosSupabase(cliente).carregarPerfil()
    expect(resultado.ok).toBe(false)
  })
})

describe('carregarPlanoAtivo', () => {
  it('devolve null quando ainda não há plano', async () => {
    const { cliente, from, construtor } = clienteFalso({ select: { data: null } })
    const resultado = await criarDadosSupabase(cliente).carregarPlanoAtivo()
    expect(from).toHaveBeenCalledWith('plans')
    expect(construtor.eq).toHaveBeenCalledWith('is_active', true)
    expect(resultado).toEqual({ ok: true, valor: null })
  })

  it('converte o plano ativo', async () => {
    const { cliente } = clienteFalso({
      select: {
        data: {
          days_per_week: 2,
          plan_days: [
            {
              position: 1,
              weekday: 2,
              name: 'Corpo inteiro A',
              focus: 'Corpo inteiro',
              plan_exercises: [
                { position: 1, exercise_key: 'supino-plano', sets: 4, reps_min: 6, reps_max: 10, rest_seconds: 90 },
              ],
            },
          ],
        },
      },
    })
    const resultado = await criarDadosSupabase(cliente).carregarPlanoAtivo()
    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.valor?.dias[0]?.exercicios[0]?.exercicioKey).toBe('supino-plano')
    }
  })

  it('não rebenta com dados inesperados: devolve um erro', async () => {
    const { cliente } = clienteFalso({ select: { data: { days_per_week: 2, plan_days: 'estranho' } } })
    const resultado = await criarDadosSupabase(cliente).carregarPlanoAtivo()
    expect(resultado.ok).toBe(false)
  })
})

describe('guardarOnboarding', () => {
  it('chama a função segura com o perfil e o plano convertidos', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: 'um-uuid' } })
    const resultado = await criarDadosSupabase(cliente).guardarOnboarding(respostas, plano)
    expect(resultado).toEqual({ ok: true, valor: null })
    expect(rpc).toHaveBeenCalledTimes(1)
    const [nome, argumentos] = rpc.mock.calls[0] as unknown as [string, { p_profile: Record<string, unknown>; p_plan: { days: unknown[] } }]
    expect(nome).toBe('save_onboarding')
    expect(argumentos.p_profile).toMatchObject({ goal: 'musculo', days_per_week: 2, body_consent: false })
    expect(argumentos.p_plan.days).toHaveLength(2)
  })

  it('devolve o erro traduzido quando o servidor recusa', async () => {
    const { cliente } = clienteFalso({ rpc: { error: { code: 'over_request_rate_limit', message: 'x' } } })
    const resultado = await criarDadosSupabase(cliente).guardarOnboarding(respostas, plano)
    expect(resultado).toEqual({ ok: false, erro: 'Demasiados pedidos seguidos. Espera um minuto e tenta outra vez.' })
  })

  it('trata falhas de rede sem rebentar', async () => {
    const { cliente } = clienteFalso({ rpc: new TypeError('Failed to fetch') })
    const resultado = await criarDadosSupabase(cliente).guardarOnboarding(respostas, plano)
    expect(resultado).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
  })
})
