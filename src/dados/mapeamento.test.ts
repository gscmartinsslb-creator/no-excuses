import { describe, expect, it } from 'vitest'
import { BIBLIOTECA } from '../plano/biblioteca'
import { diasPadrao, gerarPlano } from '../plano/gerador'
import { DIAS_POR_SEMANA, EQUIPAMENTOS, NIVEIS, OBJETIVOS, type Plano, type RespostasPlano } from '../plano/tipos'
import { perfilDeLinha, perfilParaRpc, planoDeLinha, planoParaRpc } from './mapeamento'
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

describe('perfilDeLinha', () => {
  it('lê o nome e se o questionário está concluído', () => {
    expect(perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: '2026-12-01T10:00:00Z' })).toEqual({
      nome: 'Ana',
      onboardingConcluido: true,
    })
  })

  it('sem data de conclusão, o questionário está por fazer', () => {
    expect(perfilDeLinha({ display_name: 'Ana', onboarding_completed_at: null })).toEqual({
      nome: 'Ana',
      onboardingConcluido: false,
    })
  })

  it('aceita um nome vazio ou em falta', () => {
    expect(perfilDeLinha({ display_name: null, onboarding_completed_at: null }).nome).toBeNull()
    expect(perfilDeLinha({ display_name: '  ', onboarding_completed_at: null }).nome).toBeNull()
  })

  it('recusa quando não há perfil', () => {
    expect(() => perfilDeLinha(null)).toThrow(/perfil em falta/)
    expect(() => perfilDeLinha([])).toThrow()
  })
})
