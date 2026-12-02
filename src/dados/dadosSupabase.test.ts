import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { BIBLIOTECA } from '../plano/biblioteca'
import { gerarPlano } from '../plano/gerador'
import { criarDadosSupabase } from './dadosSupabase'
import type { RespostasOnboarding } from './tipos'

type Resposta = { data?: unknown; error?: unknown }
type ChamadaRpc = [string, Record<string, unknown> | undefined]

function clienteFalso(respostas: {
  select?: Resposta
  proprios?: Resposta
  favoritos?: Resposta | Error
  rpc?: Resposta | Error
}) {
  // A tabela das favoritas é lida com "await ...select(...).order(...).limit(...)".
  const construtorFavoritos = {
    select: vi.fn(() => construtorFavoritos),
    order: vi.fn(() => construtorFavoritos),
    limit: vi.fn(() => construtorFavoritos),
    then: (resolver: (v: unknown) => unknown, rejeitar?: (e: unknown) => unknown) =>
      (respostas.favoritos instanceof Error
        ? Promise.reject(respostas.favoritos)
        : Promise.resolve({ data: [], error: null, ...respostas.favoritos })
      ).then(resolver, rejeitar),
  }
  // A tabela dos exercícios próprios é lida com "await ...select(...)" (sem maybeSingle).
  const construtorProprios = {
    select: vi.fn(() => construtorProprios),
    then: (resolver: (v: unknown) => unknown, rejeitar?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null, ...respostas.proprios }).then(resolver, rejeitar),
  }
  const construtor = {
    select: vi.fn(() => construtor),
    eq: vi.fn(() => construtor),
    maybeSingle: vi.fn(async () => ({ data: null, error: null, ...respostas.select })),
  }
  const from = vi.fn((tabela: string) =>
    tabela === 'user_exercises' ? construtorProprios : tabela === 'favorite_quotes' ? construtorFavoritos : construtor,
  )
  const rpc = vi.fn(async () => {
    if (respostas.rpc instanceof Error) throw respostas.rpc
    return { data: null, error: null, ...respostas.rpc }
  })
  return { cliente: { from, rpc } as unknown as SupabaseClient, from, rpc, construtor, construtorFavoritos }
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

describe('exercícios próprios', () => {
  const planoComProprio = {
    days_per_week: 2,
    plan_days: [
      {
        id: 'dia-1',
        position: 1,
        weekday: 2,
        name: 'A',
        focus: 'f',
        plan_exercises: [
          { id: 'pe-1', position: 1, exercise_key: 'supino-plano', user_exercise_id: null, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 60 },
          { id: 'pe-2', position: 2, exercise_key: null, user_exercise_id: 'abc', sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 60 },
        ],
      },
    ],
  }

  it('o plano traz os identificadores e os exercícios próprios', async () => {
    const { cliente, from } = clienteFalso({
      select: { data: planoComProprio },
      proprios: { data: [{ id: 'abc', name: 'Remada no TRX', muscle_group: 'costas', is_timed: false }] },
    })
    const r = await criarDadosSupabase(cliente).carregarPlanoAtivo()
    expect(from).toHaveBeenCalledWith('user_exercises')
    expect(r.ok).toBe(true)
    if (r.ok) {
      const dia = r.valor?.dias[0]
      expect(dia?.id).toBe('dia-1')
      expect(dia?.exercicios.map((e) => [e.id, e.exercicioKey])).toEqual([
        ['pe-1', 'supino-plano'],
        ['pe-2', 'u:abc'],
      ])
      expect(r.valor?.proprios).toEqual({
        'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false },
      })
    }
  })

  it('sem exercícios próprios no plano, nem sequer pergunta pela tabela deles', async () => {
    const semProprio = structuredClone(planoComProprio)
    semProprio.plan_days[0]!.plan_exercises.pop()
    const { cliente, from } = clienteFalso({ select: { data: semProprio } })
    const r = await criarDadosSupabase(cliente).carregarPlanoAtivo()
    expect(r.ok).toBe(true)
    expect(from).not.toHaveBeenCalledWith('user_exercises')
    if (r.ok) expect(r.valor?.proprios).toBeUndefined()
  })

  it('se falhar a ler os exercícios próprios, devolve um erro (e não um plano com nomes em falta)', async () => {
    const { cliente } = clienteFalso({
      select: { data: planoComProprio },
      proprios: { error: { name: 'AuthRetryableFetchError', message: 'x' } },
    })
    expect(await criarDadosSupabase(cliente).carregarPlanoAtivo()).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
  })

  it('adicionarExercicioProprio envia todos os campos', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: 'um-uuid' } })
    const r = await criarDadosSupabase(cliente).adicionarExercicioProprio('dia-1', {
      nome: 'Remada no TRX',
      grupo: 'costas',
      tempo: false,
      series: 3,
      repsMin: 8,
      repsMax: 12,
      descansoSeg: 60,
    })
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'add_custom_exercise',
      {
        p_plan_day_id: 'dia-1',
        p_name: 'Remada no TRX',
        p_group: 'costas',
        p_timed: false,
        p_sets: 3,
        p_reps_min: 8,
        p_reps_max: 12,
        p_rest: 60,
        p_video: null,
      },
    ])
    expect(r).toEqual({ ok: true, valor: null })
  })

  it('mostra a mensagem clara do servidor quando se atinge um limite', async () => {
    const { cliente } = clienteFalso({
      rpc: { error: { code: '54000', message: 'Este dia já tem o máximo de 12 exercícios' } },
    })
    const r = await criarDadosSupabase(cliente).adicionarExercicioProprio('dia-1', {
      nome: 'x1',
      grupo: 'core',
      tempo: false,
      series: 3,
      repsMin: 8,
      repsMax: 12,
      descansoSeg: 60,
    })
    expect(r).toEqual({ ok: false, erro: 'Este dia já tem o máximo de 12 exercícios' })
  })

  it('adicionarExercicioDaBiblioteca envia a chave e os valores escolhidos', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: 'um-uuid' } })
    const r = await criarDadosSupabase(cliente).adicionarExercicioDaBiblioteca('dia-1', 'rosca-scott', {
      series: 4,
      repsMin: 10,
      repsMax: 15,
      descansoSeg: 60,
    })
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'add_library_exercise',
      { p_plan_day_id: 'dia-1', p_exercise_key: 'rosca-scott', p_sets: 4, p_reps_min: 10, p_reps_max: 15, p_rest: 60 },
    ])
    expect(r).toEqual({ ok: true, valor: null })
  })

  it('exercício repetido no dia e último exercício do dia mostram a mensagem clara do servidor', async () => {
    const repetido = clienteFalso({ rpc: { error: { code: '23505', message: 'Este exercício já está neste dia' } } })
    expect(
      await criarDadosSupabase(repetido.cliente).adicionarExercicioDaBiblioteca('d', 'rosca-scott', {
        series: 3,
        repsMin: 8,
        repsMax: 10,
        descansoSeg: 60,
      }),
    ).toEqual({ ok: false, erro: 'Este exercício já está neste dia' })
    const ultimo = clienteFalso({ rpc: { error: { code: '23514', message: 'Cada dia precisa de pelo menos 1 exercício' } } })
    expect(await criarDadosSupabase(ultimo.cliente).removerExercicioDoPlano('pe-1')).toEqual({
      ok: false,
      erro: 'Cada dia precisa de pelo menos 1 exercício',
    })
  })

  it('outros erros de restrição continuam genéricos (nunca expõem detalhes internos)', async () => {
    const { cliente } = clienteFalso({
      rpc: { error: { code: '23514', message: 'new row violates check constraint "plan_exercises_sets_check"' } },
    })
    expect(await criarDadosSupabase(cliente).removerExercicioDoPlano('pe-1')).toEqual({
      ok: false,
      erro: 'Algo correu mal. Tenta outra vez dentro de instantes.',
    })
  })

  it('atualizar, trocar e reordenar o plano chamam as funções certas', async () => {
    const p = { series: 4, repsMin: 8, repsMax: 12, descansoSeg: 75 }
    const a = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(a.cliente).atualizarExercicioDoPlano('pe-1', p)).toEqual({ ok: true, valor: true })
    expect(a.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'update_plan_exercise',
      { p_plan_exercise_id: 'pe-1', p_sets: 4, p_reps_min: 8, p_reps_max: 12, p_rest: 75 },
    ])
    const t = clienteFalso({ rpc: { data: 'novo-id' } })
    expect(await criarDadosSupabase(t.cliente).trocarExercicioDoPlano('pe-1', 'rosca-scott', p)).toEqual({ ok: true, valor: null })
    expect(t.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'swap_plan_exercise',
      { p_plan_exercise_id: 'pe-1', p_new_key: 'rosca-scott', p_sets: 4, p_reps_min: 8, p_reps_max: 12, p_rest: 75 },
    ])
    const o = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(o.cliente).reordenarExerciciosDoDia('dia-1', ['pe-2', 'pe-1'])).toEqual({ ok: true, valor: null })
    expect(o.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'reorder_plan_exercises',
      { p_plan_day_id: 'dia-1', p_ids: ['pe-2', 'pe-1'] },
    ])
  })

  it('erros ao editar o plano viram mensagens em português', async () => {
    const { cliente } = clienteFalso({ rpc: new TypeError('Failed to fetch') })
    expect(await criarDadosSupabase(cliente).reordenarExerciciosDoDia('dia-1', ['pe-1'])).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
    const dup = clienteFalso({ rpc: { error: { code: '23505', message: 'Este exercício já está neste dia' } } })
    const p = { series: 3, repsMin: 8, repsMax: 10, descansoSeg: 60 }
    expect(await criarDadosSupabase(dup.cliente).trocarExercicioDoPlano('pe-1', 'rosca-scott', p)).toEqual({
      ok: false,
      erro: 'Este exercício já está neste dia',
    })
  })

  it('removerExercicioDoPlano devolve se algo foi removido', async () => {
    const feito = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(feito.cliente).removerExercicioDoPlano('pe-2')).toEqual({ ok: true, valor: true })
    expect(feito.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['remove_plan_exercise', { p_plan_exercise_id: 'pe-2' }])
    const nada = clienteFalso({ rpc: { data: false } })
    expect(await criarDadosSupabase(nada.cliente).removerExercicioDoPlano('pe-2')).toEqual({ ok: true, valor: false })
  })

  it('falhas de rede viram mensagens em português', async () => {
    const { cliente } = clienteFalso({ rpc: new TypeError('Failed to fetch') })
    expect(await criarDadosSupabase(cliente).removerExercicioDoPlano('pe-2')).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
  })
})

describe('treinos e séries', () => {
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

describe('histórico de cargas', () => {
  it('pede ao servidor a melhor carga de cada exercício e converte-a', async () => {
    const { cliente, rpc } = clienteFalso({
      rpc: {
        data: [
          { exercise_key: 'supino-plano', workout_date: '2026-11-24', best_weight: '62.50', best_reps: 8 },
          { exercise_key: 'u:abc', workout_date: '2026-11-26', best_weight: 10, best_reps: 12 },
        ],
      },
    })
    const r = await criarDadosSupabase(cliente).carregarHistoricoDeCargas()
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['weight_history'])
    expect(r).toEqual({
      ok: true,
      valor: [
        { exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 62.5, reps: 8 },
        { exercicioKey: 'u:abc', data: '2026-11-26', pesoKg: 10, reps: 12 },
      ],
    })
  })

  it('uma resposta estranha vira erro, nunca recordes inventados', async () => {
    const { cliente } = clienteFalso({ rpc: { data: [{ exercise_key: 'x', workout_date: 'ontem', best_weight: 1, best_reps: 1 }] } })
    expect((await criarDadosSupabase(cliente).carregarHistoricoDeCargas()).ok).toBe(false)
  })

  it('erros do servidor e falhas de rede viram mensagens em português', async () => {
    const doServidor = clienteFalso({ rpc: { error: { code: 'over_request_rate_limit', message: 'x' } } })
    expect(await criarDadosSupabase(doServidor.cliente).carregarHistoricoDeCargas()).toEqual({
      ok: false,
      erro: 'Demasiados pedidos seguidos. Espera um minuto e tenta outra vez.',
    })
    const deRede = clienteFalso({ rpc: new TypeError('Failed to fetch') })
    expect(await criarDadosSupabase(deRede.cliente).carregarHistoricoDeCargas()).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
  })
})

describe('frases favoritas', () => {
  it('lê os identificadores, as mais recentes primeiro e com limite', async () => {
    const { cliente, from, construtorFavoritos } = clienteFalso({
      favoritos: { data: [{ quote_id: 'q7' }, { quote_id: 'q3' }, { quote_id: 'q7' }] },
    })
    const r = await criarDadosSupabase(cliente).carregarFavoritos()
    expect(from).toHaveBeenCalledWith('favorite_quotes')
    expect(construtorFavoritos.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(construtorFavoritos.limit).toHaveBeenCalledWith(200)
    expect(r).toEqual({ ok: true, valor: ['q7', 'q3'] }) // sem repetições
  })

  it('um identificador estranho vindo do servidor vira erro', async () => {
    const { cliente } = clienteFalso({ favoritos: { data: [{ quote_id: "q1'; drop table x" }] } })
    expect((await criarDadosSupabase(cliente).carregarFavoritos()).ok).toBe(false)
  })

  it('erros ao ler viram mensagens em português', async () => {
    const doServidor = clienteFalso({ favoritos: { error: { code: 'over_request_rate_limit', message: 'x' } } })
    expect(await criarDadosSupabase(doServidor.cliente).carregarFavoritos()).toEqual({
      ok: false,
      erro: 'Demasiados pedidos seguidos. Espera um minuto e tenta outra vez.',
    })
    const deRede = clienteFalso({ favoritos: new TypeError('Failed to fetch') })
    expect(await criarDadosSupabase(deRede.cliente).carregarFavoritos()).toEqual({
      ok: false,
      erro: 'Sem ligação à internet. Tenta outra vez.',
    })
  })

  it('guardar e tirar chamam as funções seguras com o identificador', async () => {
    const guardar = clienteFalso({ rpc: { data: null } })
    expect(await criarDadosSupabase(guardar.cliente).guardarFavorito('q12')).toEqual({ ok: true, valor: null })
    expect(guardar.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['add_favorite_quote', { p_quote_id: 'q12' }])

    const tirar = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(tirar.cliente).removerFavorito('q12')).toEqual({ ok: true, valor: null })
    expect(tirar.rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['remove_favorite_quote', { p_quote_id: 'q12' }])
  })

  it('o limite de 200 favoritas chega ao ecrã em português, tal como o servidor o diz', async () => {
    const { cliente } = clienteFalso({
      rpc: { error: { code: '54000', message: 'Atingiste o limite de 200 frases favoritas' } },
    })
    const r = await criarDadosSupabase(cliente).guardarFavorito('q12')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toContain('200 frases favoritas')
  })

  it.each([
    ['guardarFavorito', (d: ReturnType<typeof criarDadosSupabase>) => d.guardarFavorito('q1')],
    ['removerFavorito', (d: ReturnType<typeof criarDadosSupabase>) => d.removerFavorito('q1')],
  ])('%s: falhas de rede viram mensagens em português', async (_nome, executar) => {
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

describe('notas e séries por músculo (Fase 3)', () => {
  it('guardarNota chama save_exercise_note com a data, o exercício e o texto', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: null } })
    const r = await criarDadosSupabase(cliente).guardarNota('2026-11-28', 'supino-plano', 'Banco na 3.ª marca')
    expect(r.ok).toBe(true)
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual([
      'save_exercise_note',
      { p_date: '2026-11-28', p_exercise_key: 'supino-plano', p_note: 'Banco na 3.ª marca' },
    ])
  })

  it('carregarNotasDoDia lê day_notes', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: [{ exercise_key: 'supino-plano', note: 'ok' }] } })
    const r = await criarDadosSupabase(cliente).carregarNotasDoDia('2026-11-28')
    expect(r).toEqual({ ok: true, valor: [{ exercicioKey: 'supino-plano', texto: 'ok' }] })
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['day_notes', { p_date: '2026-11-28' }])
  })

  it('carregarUltimasNotas sem exercícios nem sequer chama o servidor', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: [] } })
    const r = await criarDadosSupabase(cliente).carregarUltimasNotas([], '2026-12-01')
    expect(r).toEqual({ ok: true, valor: [] })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('carregarSeriesPorMusculo lê weekly_muscle_sets', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: [{ week_start: '2026-11-30', muscle_group: 'peito', sets: 4 }] } })
    const r = await criarDadosSupabase(cliente).carregarSeriesPorMusculo(2)
    expect(r).toEqual({ ok: true, valor: [{ semana: '2026-11-30', grupo: 'peito', series: 4 }] })
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['weekly_muscle_sets', { p_weeks: 2 }])
  })

  it('uma resposta estranha vira erro em vez de rebentar', async () => {
    const { cliente } = clienteFalso({ rpc: { data: [{ week_start: 'x', muscle_group: 'peito', sets: 4 }] } })
    const r = await criarDadosSupabase(cliente).carregarSeriesPorMusculo(2)
    expect(r.ok).toBe(false)
  })
})

describe('pausas do streak (Fase 4)', () => {
  it('carregarPausas lê my_pauses', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: [{ week_start: '2026-11-16' }] } })
    const r = await criarDadosSupabase(cliente).carregarPausas()
    expect(r).toEqual({ ok: true, valor: ['2026-11-16'] })
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['my_pauses'])
  })
  it('declararPausa chama declare_pause', async () => {
    const { cliente, rpc } = clienteFalso({ rpc: { data: '2026-11-30' } })
    expect((await criarDadosSupabase(cliente).declararPausa()).ok).toBe(true)
    expect(rpc.mock.calls[0] as unknown as ChamadaRpc).toEqual(['declare_pause'])
  })
  it('a regra das 8 semanas chega à pessoa em português', async () => {
    const { cliente } = clienteFalso({
      rpc: { error: { code: '23514', message: 'Só podes pausar uma semana a cada 8 semanas' } },
    })
    expect(await criarDadosSupabase(cliente).declararPausa()).toEqual({
      ok: false,
      erro: 'Só podes pausar uma semana a cada 8 semanas',
    })
  })
  it('cancelarPausa devolve se havia pausa', async () => {
    const { cliente } = clienteFalso({ rpc: { data: true } })
    expect(await criarDadosSupabase(cliente).cancelarPausa()).toEqual({ ok: true, valor: true })
  })
})
