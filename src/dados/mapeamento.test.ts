import { describe, expect, it } from 'vitest'
import { BIBLIOTECA } from '../plano/biblioteca'
import { diasPadrao, gerarPlano } from '../plano/gerador'
import { DIAS_POR_SEMANA, EQUIPAMENTOS, NIVEIS, OBJETIVOS, type Plano, type RespostasPlano } from '../plano/tipos'
import {
  chavesProprias,
  exercicioProprioParaRpc,
  exerciciosProprios,
  favoritosDeLinhas,
  historicoDeLinhas,
  notasDeLinhas,
  pausasDeLinhas,
  seriesPorMusculoDeLinhas,
  ultimasNotasDeLinhas,
  perfilDeLinha,
  perfilParaRpc,
  planoDeLinha,
  planoParaRpc,
  seriesDeLinhas,
  treinosDeLinhas,
} from './mapeamento'
import type { RespostasOnboarding } from './tipos'

function respostas(parcial: Partial<RespostasOnboarding> = {}): RespostasOnboarding {
  return {
    objetivo: 'musculo',
    nivel: 'intermedio',
    diasPorSemana: 2,
    diasSemana: [2, 4],
    equipamento: 'ginasio',
    duracaoMin: 60,
    corpo: null,
    ...parcial,
  }
}

/** Simula o que o Supabase devolve para um plano (linhas aninhadas, em snake_case). */
function comoLinhaDaBaseDeDados(rpc: ReturnType<typeof planoParaRpc>, diasPorSemana: number) {
  const dias = rpc.days as Array<Record<string, unknown>>
  return {
    days_per_week: diasPorSemana,
    plan_days: dias.map((d) => ({
      position: d.position,
      weekday: d.weekday,
      name: d.name,
      focus: d.focus,
      plan_exercises: d.exercises,
    })),
  }
}

describe('perfilParaRpc', () => {
  it('sem dados do corpo, não envia nenhum e não há consentimento', () => {
    const p = perfilParaRpc(respostas())
    expect(p).toEqual({
      goal: 'musculo',
      level: 'intermedio',
      days_per_week: 2,
      equipment: 'ginasio',
      session_minutes: 60,
      body_consent: false,
    })
    expect(p).not.toHaveProperty('age')
    expect(p).not.toHaveProperty('weight_kg')
  })

  it('com dados do corpo, envia-os com o consentimento', () => {
    const p = perfilParaRpc(respostas({ corpo: { idade: 30, alturaCm: 180, pesoKg: 80.5, sexo: 'masculino' } }))
    expect(p).toMatchObject({ body_consent: true, age: 30, height_cm: 180, weight_kg: 80.5, sex: 'masculino' })
  })
})

describe('planoParaRpc', () => {
  const plano = gerarPlano(
    { objetivo: 'musculo', nivel: 'intermedio', diasPorSemana: 2, diasSemana: [2, 4], equipamento: 'ginasio', duracaoMin: 60 },
    BIBLIOTECA,
  )

  it('converte para snake_case com posições a começar em 1', () => {
    const rpc = planoParaRpc(plano)
    const dias = rpc.days as Array<{ position: number; weekday: number; exercises: Array<Record<string, unknown>> }>
    expect(dias).toHaveLength(2)
    expect(dias.map((d) => d.position)).toEqual([1, 2])
    expect(dias.map((d) => d.weekday)).toEqual([2, 4])
    expect(dias[0]!.exercises.map((e) => e.position)).toEqual([1, 2, 3, 4, 5, 6])
    expect(Object.keys(dias[0]!.exercises[0]!).sort()).toEqual(
      ['exercise_key', 'position', 'reps_max', 'reps_min', 'rest_seconds', 'sets'].sort(),
    )
  })

  it('não envia dados a mais (só o que a base de dados espera)', () => {
    const rpc = planoParaRpc(plano)
    expect(Object.keys(rpc)).toEqual(['days'])
  })
})

describe('ida e volta: gerar, guardar e ler dá o mesmo plano', () => {
  it('para uma amostra de combinações do questionário', () => {
    let testadas = 0
    for (const diasPorSemana of DIAS_POR_SEMANA) {
      for (const nivel of NIVEIS) {
        for (const equipamento of EQUIPAMENTOS) {
          for (const objetivo of OBJETIVOS) {
            const r: RespostasPlano = {
              objetivo,
              nivel,
              diasPorSemana,
              diasSemana: diasPadrao(diasPorSemana),
              equipamento,
              duracaoMin: 60,
            }
            const plano = gerarPlano(r, BIBLIOTECA)
            const lido = planoDeLinha(comoLinhaDaBaseDeDados(planoParaRpc(plano), plano.diasPorSemana))
            expect(lido).toEqual(plano)
            testadas += 1
          }
        }
      }
    }
    expect(testadas).toBe(180)
  })
})

describe('planoDeLinha', () => {
  const linha = {
    days_per_week: 2,
    plan_days: [
      {
        position: 2,
        weekday: 4,
        name: 'B',
        focus: 'f',
        plan_exercises: [
          { position: 2, exercise_key: 'puxada-alta', sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 90 },
          { position: 1, exercise_key: 'hip-thrust', sets: 4, reps_min: 6, reps_max: 8, rest_seconds: 90 },
        ],
      },
      {
        position: 1,
        weekday: 2,
        name: 'A',
        focus: 'f',
        plan_exercises: [],
      },
    ],
  }

  it('ordena os dias e os exercícios pela posição, mesmo que cheguem desordenados', () => {
    const plano: Plano = planoDeLinha(linha)
    expect(plano.dias.map((d) => d.nome)).toEqual(['A', 'B'])
    expect(plano.dias[1]!.exercicios.map((e) => e.exercicioKey)).toEqual(['hip-thrust', 'puxada-alta'])
  })

  it('recusa respostas mal formadas em vez de as mostrar às cegas', () => {
    expect(() => planoDeLinha(null)).toThrow(/plano em falta/)
    expect(() => planoDeLinha('texto')).toThrow()
    expect(() => planoDeLinha({ days_per_week: 2 })).toThrow(/plan_days/)
    expect(() => planoDeLinha({ days_per_week: '2', plan_days: [] })).toThrow(/days_per_week/)
    expect(() => planoDeLinha({ ...linha, plan_days: [{ ...linha.plan_days[0], weekday: 'quarta' }] })).toThrow(/weekday/)
    expect(() =>
      planoDeLinha({ ...linha, plan_days: [{ ...linha.plan_days[0], plan_exercises: [{ position: 1 }] }] }),
    ).toThrow()
  })
})

describe('exercícios próprios no plano', () => {
  const linha = {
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
          { id: 'pe-2', position: 2, exercise_key: null, user_exercise_id: 'abc-123', sets: 2, reps_min: 30, reps_max: 45, rest_seconds: 45 },
        ],
      },
    ],
  }

  it('usa a chave "u:<id>" para os exercícios próprios e guarda os identificadores', () => {
    const plano = planoDeLinha(linha)
    expect(plano.dias[0]?.id).toBe('dia-1')
    expect(plano.dias[0]?.exercicios.map((e) => e.exercicioKey)).toEqual(['supino-plano', 'u:abc-123'])
    expect(plano.dias[0]?.exercicios.map((e) => e.id)).toEqual(['pe-1', 'pe-2'])
  })

  it('junta os dados dos exercícios próprios ao plano, só quando existem', () => {
    expect(planoDeLinha(linha).proprios).toBeUndefined()
    const proprios = { 'u:abc-123': { nome: 'Prancha lenta', grupo: 'core' as const, tempo: true } }
    expect(planoDeLinha(linha, proprios).proprios).toEqual(proprios)
  })

  it('recusa uma linha do plano sem nenhum exercício identificado', () => {
    const mau = structuredClone(linha) as { plan_days: Array<{ plan_exercises: Array<Record<string, unknown>> }> }
    mau.plan_days[0]!.plan_exercises[1] = { ...mau.plan_days[0]!.plan_exercises[1], user_exercise_id: null }
    expect(() => planoDeLinha(mau)).toThrow(/sem identificação/)
  })

  it('chavesProprias encontra só as chaves "u:" sem repetições', () => {
    const plano = planoDeLinha(linha)
    expect(chavesProprias(plano)).toEqual(['u:abc-123'])
    expect(chavesProprias({ diasPorSemana: 2, dias: [] })).toEqual([])
  })

  it('exerciciosProprios converte as linhas e valida o grupo muscular', () => {
    expect(
      exerciciosProprios([
        { id: 'a', name: 'Remada no TRX', muscle_group: 'costas', is_timed: false },
        { id: 'b', name: 'Prancha', muscle_group: 'core', is_timed: true },
      ]),
    ).toEqual({
      'u:a': { nome: 'Remada no TRX', grupo: 'costas', tempo: false },
      'u:b': { nome: 'Prancha', grupo: 'core', tempo: true },
    })
    expect(() => exerciciosProprios([{ id: 'a', name: 'X', muscle_group: 'dedos', is_timed: false }])).toThrow(/grupo muscular desconhecido/)
    expect(() => exerciciosProprios(null)).toThrow()
    expect(() => exerciciosProprios([null])).toThrow()
  })

  it('exercicioProprioParaRpc converte para os nomes da base de dados', () => {
    expect(
      exercicioProprioParaRpc('dia-1', {
        nome: 'X1',
        grupo: 'core',
        tempo: true,
        series: 3,
        repsMin: 30,
        repsMax: 45,
        descansoSeg: 45,
      }),
    ).toEqual({
      p_plan_day_id: 'dia-1',
      p_name: 'X1',
      p_group: 'core',
      p_timed: true,
      p_sets: 3,
      p_reps_min: 30,
      p_reps_max: 45,
      p_rest: 45,
      p_video: null,
    })
  })
})

describe('perfilDeLinha', () => {
  const criado = '2026-11-30T09:00:00+00:00'

  it('lê o nome, se o questionário está concluído e o dia de arranque', () => {
    expect(
      perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: '2026-12-01T10:00:00Z', created_at: criado }),
    ).toEqual({ nome: 'Ana', onboardingConcluido: true, inicio: '2026-11-30' })
  })

  it('sem data de conclusão, o questionário está por fazer', () => {
    expect(perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: null, created_at: criado })).toEqual({
      nome: 'Ana',
      onboardingConcluido: false,
      inicio: '2026-11-30',
    })
  })

  it('aceita um nome vazio ou em falta', () => {
    expect(perfilDeLinha({ display_name: null, onboarding_completed_at: null, created_at: criado }).nome).toBeNull()
    expect(perfilDeLinha({ display_name: '  ', onboarding_completed_at: null, created_at: criado }).nome).toBeNull()
  })

  it('o dia de arranque é o dia em Lisboa, não o de UTC', () => {
    // 23:30 UTC de 14 de julho já é dia 15 em Lisboa
    const linha = { display_name: 'Ana', onboarding_completed_at: null, created_at: '2026-07-14T23:30:00+00:00' }
    expect(perfilDeLinha(linha).inicio).toBe('2026-07-15')
  })

  it('recusa quando não há perfil ou a data de criação falta ou é inválida', () => {
    expect(() => perfilDeLinha(null)).toThrow(/perfil em falta/)
    expect(() => perfilDeLinha([])).toThrow()
    expect(() => perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: null })).toThrow(/created_at/)
    expect(() => perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: null, created_at: 'ontem' })).toThrow(
      /não é uma data/,
    )
  })
})

describe('treinosDeLinhas', () => {
  it('converte o resumo dos treinos', () => {
    expect(
      treinosDeLinhas([
        { workout_date: '2026-12-01', plan_day: 'Empurrar', exercises: 3, sets: 9 },
        { workout_date: '2026-11-26', plan_day: null, exercises: 0, sets: 0 },
      ]),
    ).toEqual([
      { data: '2026-12-01', planoDia: 'Empurrar', exercicios: 3, series: 9 },
      { data: '2026-11-26', planoDia: null, exercicios: 0, series: 0 },
    ])
  })

  it('uma lista vazia dá uma lista vazia', () => {
    expect(treinosDeLinhas([])).toEqual([])
  })

  it('recusa o que não é uma lista, datas impossíveis e números em falta', () => {
    expect(() => treinosDeLinhas(null)).toThrow()
    expect(() => treinosDeLinhas({})).toThrow()
    expect(() => treinosDeLinhas([null])).toThrow(/treino inválido/)
    expect(() => treinosDeLinhas([{ workout_date: '2026-02-30', plan_day: null, exercises: 0, sets: 0 }])).toThrow(/data/)
    expect(() => treinosDeLinhas([{ workout_date: '2026-12-01', plan_day: null, exercises: '2', sets: 0 }])).toThrow(/exercises/)
  })
})

describe('seriesDeLinhas', () => {
  it('converte séries, aceitando a carga como número ou como texto', () => {
    expect(
      seriesDeLinhas([
        { exercise_key: 'supino-plano', set_number: 1, reps: 8, weight_kg: 62.5 },
        { exercise_key: 'supino-plano', set_number: 2, reps: 6, weight_kg: '62.50' },
        { exercise_key: 'prancha', set_number: 1, reps: 45, weight_kg: '0' },
      ]),
    ).toEqual([
      { exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 62.5 },
      { exercicioKey: 'supino-plano', numero: 2, reps: 6, pesoKg: 62.5 },
      { exercicioKey: 'prancha', numero: 1, reps: 45, pesoKg: 0 },
    ])
  })

  it('recusa cargas que não são números', () => {
    expect(() => seriesDeLinhas([{ exercise_key: 'x', set_number: 1, reps: 8, weight_kg: 'muito' }])).toThrow(/weight_kg/)
    expect(() => seriesDeLinhas([{ exercise_key: 'x', set_number: 1, reps: 8, weight_kg: '' }])).toThrow(/weight_kg/)
    expect(() => seriesDeLinhas([{ exercise_key: 'x', set_number: 1, reps: 8, weight_kg: null }])).toThrow()
    expect(() => seriesDeLinhas(undefined)).toThrow()
  })
})

describe('historicoDeLinhas', () => {
  it('converte o histórico (melhor série de cada treino)', () => {
    expect(
      historicoDeLinhas([{ exercise_key: 'supino-plano', workout_date: '2026-11-24', best_weight: '60.00', best_reps: 8 }]),
    ).toEqual([{ exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 }])
  })

  it('recusa linhas mal formadas', () => {
    expect(() => historicoDeLinhas([{ exercise_key: 'x', workout_date: 'hoje', best_weight: 1, best_reps: 1 }])).toThrow(/data/)
    expect(() => historicoDeLinhas([{ exercise_key: 'x', workout_date: '2026-11-24', best_weight: 1 }])).toThrow(/best_reps/)
    expect(() => historicoDeLinhas('texto')).toThrow()
  })
})

describe('favoritosDeLinhas', () => {
  it('devolve os identificadores pela ordem do servidor, sem repetições', () => {
    expect(favoritosDeLinhas([{ quote_id: 'q7' }, { quote_id: 'q3' }, { quote_id: 'q7' }])).toEqual(['q7', 'q3'])
  })

  it('sem linhas, devolve uma lista vazia', () => {
    expect(favoritosDeLinhas([])).toEqual([])
  })

  it.each([
    ['uma resposta que não é lista', { quote_id: 'q1' }],
    ['uma linha que não é objeto', ['q1']],
    ['um identificador em falta', [{}]],
    ['um identificador de outro tipo', [{ quote_id: 1 }]],
    ['um identificador fora do formato', [{ quote_id: 'frase-1' }]],
    ['um identificador demasiado longo', [{ quote_id: 'q12345' }]],
    ['um identificador com código à mistura', [{ quote_id: "q1'; drop table x" }]],
  ])('recusa %s', (_nome, entrada) => {
    expect(() => favoritosDeLinhas(entrada)).toThrow()
  })
})

describe('notas e séries por músculo (Fase 3)', () => {
  it('converte as notas', () => {
    expect(notasDeLinhas([{ exercise_key: 'supino-plano', note: 'Banco na 3.ª marca' }])).toEqual([
      { exercicioKey: 'supino-plano', texto: 'Banco na 3.ª marca' },
    ])
    expect(() => notasDeLinhas([{ exercise_key: 'x' }])).toThrow()
    expect(() => notasDeLinhas('nada')).toThrow()
  })
  it('converte a última nota com data', () => {
    expect(ultimasNotasDeLinhas([{ exercise_key: 'a', note_date: '2026-12-01', note: 'ok' }])).toEqual([
      { exercicioKey: 'a', data: '2026-12-01', texto: 'ok' },
    ])
    expect(() => ultimasNotasDeLinhas([{ exercise_key: 'a', note_date: 'ontem', note: 'ok' }])).toThrow()
  })
  it('converte as séries por músculo e recusa grupos desconhecidos', () => {
    expect(seriesPorMusculoDeLinhas([{ week_start: '2026-11-30', muscle_group: 'peito', sets: 6 }])).toEqual([
      { semana: '2026-11-30', grupo: 'peito', series: 6 },
    ])
    expect(() => seriesPorMusculoDeLinhas([{ week_start: '2026-11-30', muscle_group: 'unhas', sets: 6 }])).toThrow()
  })
})

describe('pausas do streak (Fase 4)', () => {
  it('converte as semanas pausadas e recusa datas más', () => {
    expect(pausasDeLinhas([{ week_start: '2026-11-16' }, { week_start: '2026-12-14' }])).toEqual(['2026-11-16', '2026-12-14'])
    expect(pausasDeLinhas([])).toEqual([])
    expect(() => pausasDeLinhas([{ week_start: 'x' }])).toThrow()
    expect(() => pausasDeLinhas(null)).toThrow()
  })
})

describe('metasDeLinhas (histórico de planos)', () => {
  it('converte a hora de criação para o dia em Lisboa', async () => {
    const { metasDeLinhas } = await import('./mapeamento')
    expect(
      metasDeLinhas([
        { days_per_week: 2, created_at: '2026-11-01T10:00:00+00:00' },
        { days_per_week: 3, created_at: '2026-12-01T23:30:00+00:00' },
      ]),
    ).toEqual([
      { desde: '2026-11-01', dias: 2 },
      { desde: '2026-12-01', dias: 3 },
    ])
  })

  it('recusa linhas estranhas', async () => {
    const { metasDeLinhas } = await import('./mapeamento')
    expect(() => metasDeLinhas([{ days_per_week: 'x', created_at: '2026-11-01T10:00:00Z' }])).toThrow()
  })
})
