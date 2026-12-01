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
      select: {
        data: { display_name: 'Ana', onboarding_completed_at: null, created_at: '2026-11-30T09:00:00+00:00' },
      },
    })
    const resultado = await criarDadosSupabase(cliente).carregarPerfil()
    expect(from).toHaveBeenCalledWith('profiles')
    expect(construtor.select).toHaveBeenCalledWith('display_name, onboarding_completed_at, created_at')
    expect(resultado).toEqual({ ok: true, valor: { nome: 'Ana', onboardingConcluido: false, inicio: '2026-11-30' } })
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

describe('treinos e séries', () => {
  type ChamadaRpc = [string, Record<string, unknown> | undefined]
  const chamada = (rpc: ReturnType<typeof clienteFalso>['rpc']) => rpc.mock.calls[0] as unknown as ChamadaRpc

  it('carregarTreinos lê o resumo e converte-o', async () => {
    const { cliente, rpc } = clienteFalso({
      rpc: { data: [{ workout_date: '2026-12-01', plan_day: 'Empurrar', exercises: 2, sets: 6 }] },
    })
    const r = await criarDadosSupabase(cliente).carregarTreinos()
    expect(chamada(rpc)[0]).toBe('workout_summary')
    expect(r).toEqual({ ok: true, valor: [{ data: '2026-12-01', planoDia: 'Empurrar', exercicios: 2, series: 6 }] })
  })

  it('marcarTreino envia a data e o nome do treino', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: 'um-uuid' } })
    const r = await criarDadosSupabase(cliente).marcarTreino('2026-12-01', 'Empurrar')
    expect(chamada(rpc)).toEqual(['mark_workout', { p_date: '2026-12-01', p_plan_day: 'Empurrar' }])
    expect(r).toEqual({ ok: true, valor: null })
  })

  it('marcarTreino aceita um dia sem nome de treino', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: 'um-uuid' } })
    await criarDadosSupabase(cliente).marcarTreino('2026-12-01', null)
    expect(chamada(rpc)[1]).toMatchObject({ p_plan_day: null })
  })

  it('desfazerTreino devolve se algo foi mesmo desfeito', async () => {
    const feito = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(feito.cliente).desfazerTreino('2026-12-01')).toEqual({ ok: true, valor: true })
    expect(chamada(feito.rpc)).toEqual(['undo_workout', { p_date: '2026-12-01' }])

    const recusado = clienteFalso({ rpc: { data: false } })
    expect(await criarDadosSupabase(recusado.cliente).desfazerTreino('2026-12-01')).toEqual({ ok: true, valor: false })

    const estranho = clienteFalso({ rpc: { data: null } })
    expect(await criarDadosSupabase(estranho.cliente).desfazerTreino('2026-12-01')).toEqual({ ok: true, valor: false })
  })

  it('registarSerie envia todos os campos da série', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: null } })
    const r = await criarDadosSupabase(cliente).registarSerie('2026-12-01', 'Empurrar', {
      exercicioKey: 'supino-plano',
      numero: 2,
      reps: 8,
      pesoKg: 62.5,
    })
    expect(chamada(rpc)).toEqual([
      'log_set',
      {
        p_date: '2026-12-01',
        p_exercise_key: 'supino-plano',
        p_set_number: 2,
        p_reps: 8,
        p_weight_kg: 62.5,
        p_plan_day: 'Empurrar',
      },
    ])
    expect(r).toEqual({ ok: true, valor: null })
  })

  it('apagarSerie identifica a série pela data, exercício e número', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: true } })
    await criarDadosSupabase(cliente).apagarSerie('2026-12-01', 'supino-plano', 3)
    expect(chamada(rpc)).toEqual([
      'delete_set',
      { p_date: '2026-12-01', p_exercise_key: 'supino-plano', p_set_number: 3 },
    ])
  })

  it('carregarSeriesDoDia converte as séries (carga como texto incluída)', async () => {
    const { cliente, rpc } = clienteFalso({
      rpc: { data: [{ exercise_key: 'supino-plano', set_number: 1, reps: 8, weight_kg: '60.00' }] },
    })
    const r = await criarDadosSupabase(cliente).carregarSeriesDoDia('2026-12-01')
    expect(chamada(rpc)).toEqual(['day_logs', { p_date: '2026-12-01' }])
    expect(r).toEqual({ ok: true, valor: [{ exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }] })
  })

  it('carregarHistorico pede os exercícios todos de uma vez, com limite', async () => {
    const { cliente, rpc } = clienteFalso({
      rpc: { data: [{ exercise_key: 'supino-plano', workout_date: '2026-11-24', best_weight: 60, best_reps: 8 }] },
    })
    const r = await criarDadosSupabase(cliente).carregarHistorico(['supino-plano', 'press-militar'])
    expect(chamada(rpc)).toEqual(['exercise_history', { p_keys: ['supino-plano', 'press-militar'], p_limit: 12 }])
    expect(r).toEqual({ ok: true, valor: [{ exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 }] })
  })

  it('carregarHistorico sem exercícios nem pergunta ao servidor', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: [] } })
    expect(await criarDadosSupabase(cliente).carregarHistorico([])).toEqual({ ok: true, valor: [] })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('respostas inesperadas viram um erro, nunca dados inventados', async () => {
    const { cliente } = clienteFalso({ rpc: { data: [{ workout_date: 'hoje', plan_day: null, exercises: 0, sets: 0 }] } })
    const r = await criarDadosSupabase(cliente).carregarTreinos()
    expect(r.ok).toBe(false)
  })

  it.each([
    ['carregarTreinos', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarTreinos()],
    ['marcarTreino', (d: ReturnType<typeof criarDadosSupabase>) => d.marcarTreino('2026-12-01', null)],
    ['desfazerTreino', (d: ReturnType<typeof criarDadosSupabase>) => d.desfazerTreino('2026-12-01')],
    [
      'registarSerie',
      (d: ReturnType<typeof criarDadosSupabase>) =>
        d.registarSerie('2026-12-01', null, { exercicioKey: 'x', numero: 1, reps: 1, pesoKg: 1 }),
    ],
    ['apagarSerie', (d: ReturnType<typeof criarDadosSupabase>) => d.apagarSerie('2026-12-01', 'x', 1)],
    ['carregarSeriesDoDia', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarSeriesDoDia('2026-12-01')],
    ['carregarHistorico', (d: ReturnType<typeof criarDadosSupabase>) => d.carregarHistorico(['x'])],
  ])('%s: erros do servidor e falhas de rede viram mensagens em português', async (_nome, executar) => {
    const doServidor = clienteFalso({ rpc: { error: { code: 'over_request_rate_limit', message: 'x' } } })
    expect(await executar(criarDadosSupabase(doServidor.cliente))).toEqual({
      ok: false,
      erro: 'Demasiados pedidos seguidos. Espera um minuto e tenta outra vez.',
    })

    const deRede = clienteFalso({ rpc: new TypeError('Failed to fetch') })
    expect(await executar(criarDadosSupabase(deRede.cliente))).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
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
