import { describe, expect, it } from 'vitest'
import { calcularMedalhas } from './medalhas'
import { calcularResumo } from './resumo'
import type { TreinoRegistado } from './tipos'
import { calcularXp, XP_POR_EXERCICIO_REGISTADO, XP_POR_SEMANA_CUMPRIDA, XP_POR_TREINO } from './xp'

function treino(data: string, exercicios = 0): TreinoRegistado {
  return { data, planoDia: null, exercicios, series: exercicios * 3 }
}

describe('calcularXp', () => {
  it('sem treinos não há XP', () => {
    expect(calcularXp([], 0)).toBe(0)
  })

  it('soma treinos, exercícios registados e semanas cumpridas', () => {
    expect(calcularXp([{ exercicios: 3 }, { exercicios: 0 }, { exercicios: 2 }], 1)).toBe(
      3 * XP_POR_TREINO + 5 * XP_POR_EXERCICIO_REGISTADO + XP_POR_SEMANA_CUMPRIDA,
    )
    expect(3 * XP_POR_TREINO + 5 * XP_POR_EXERCICIO_REGISTADO + XP_POR_SEMANA_CUMPRIDA).toBe(195)
  })

  it('valores negativos nunca tiram XP', () => {
    expect(calcularXp([{ exercicios: -5 }], -3)).toBe(XP_POR_TREINO)
  })
})

describe('calcularMedalhas', () => {
  const base: Parameters<typeof calcularMedalhas>[0] = { treinos: 0, semanasCumpridas: 0, semanasSeguidas: 0, recordes: 0 }
  const estado = (e: Parameters<typeof calcularMedalhas>[0]) =>
    Object.fromEntries(calcularMedalhas(e).map((m) => [m.id, m.conquistada]))
  const medalha = (e: Parameters<typeof calcularMedalhas>[0], id: string) =>
    calcularMedalhas(e).find((m) => m.id === id)

  it('começam todas por conquistar', () => {
    expect(Object.values(estado(base)).every((c) => c === false)).toBe(true)
  })

  it('o primeiro treino abre a primeira medalha', () => {
    expect(estado({ ...base, treinos: 1 })).toMatchObject({ primeiro: true, cinco: false })
  })

  it('cinco treinos abrem a segunda', () => {
    expect(estado({ ...base, treinos: 4 }).cinco).toBe(false)
    expect(estado({ ...base, treinos: 5 }).cinco).toBe(true)
  })

  it('uma semana cumprida dá a semana perfeita', () => {
    expect(estado({ ...base, semanasCumpridas: 1 })['semana-perfeita']).toBe(true)
  })

  it('quatro semanas seguidas, não só quatro semanas', () => {
    expect(estado({ ...base, semanasCumpridas: 4, semanasSeguidas: 3 })['quatro-semanas']).toBe(false)
    expect(estado({ ...base, semanasCumpridas: 4, semanasSeguidas: 4 })['quatro-semanas']).toBe(true)
  })

  it('tem nome e descrição para mostrar', () => {
    for (const m of calcularMedalhas(base)) {
      expect(m.nome.length).toBeGreaterThan(0)
      expect(m.descricao.length).toBeGreaterThan(0)
    }
  })

  it('as medalhas de treinos abrem em 10, 25 e 50', () => {
    expect(estado({ ...base, treinos: 9 }).dez).toBe(false)
    expect(estado({ ...base, treinos: 10 }).dez).toBe(true)
    expect(estado({ ...base, treinos: 24 })['vinte-e-cinco']).toBe(false)
    expect(estado({ ...base, treinos: 25 })['vinte-e-cinco']).toBe(true)
    expect(estado({ ...base, treinos: 49 }).cinquenta).toBe(false)
    expect(estado({ ...base, treinos: 50 }).cinquenta).toBe(true)
  })

  it('as medalhas de semanas seguidas abrem em 8 e 12', () => {
    expect(estado({ ...base, semanasSeguidas: 7 })['oito-semanas']).toBe(false)
    expect(estado({ ...base, semanasSeguidas: 8 })['oito-semanas']).toBe(true)
    expect(estado({ ...base, semanasSeguidas: 11 })['doze-semanas']).toBe(false)
    expect(estado({ ...base, semanasSeguidas: 12 })['doze-semanas']).toBe(true)
  })

  it('as medalhas de recordes abrem em 1, 5 e 10', () => {
    expect(estado({ ...base, recordes: 0 }).recorde).toBe(false)
    expect(estado({ ...base, recordes: 1 }).recorde).toBe(true)
    expect(estado({ ...base, recordes: 4 })['cinco-recordes']).toBe(false)
    expect(estado({ ...base, recordes: 5 })['cinco-recordes']).toBe(true)
    expect(estado({ ...base, recordes: 9 })['dez-recordes']).toBe(false)
    expect(estado({ ...base, recordes: 10 })['dez-recordes']).toBe(true)
  })

  it('se não se sabe quantos recordes há, as medalhas de recordes não aparecem (em vez de aparecerem trancadas por engano)', () => {
    const ids = calcularMedalhas({ ...base, recordes: null }).map((m) => m.id)
    expect(ids).not.toContain('recorde')
    expect(ids).not.toContain('cinco-recordes')
    expect(ids).not.toContain('dez-recordes')
    expect(ids).toContain('primeiro')
  })

  it('mostra quanto falta: o atual nunca passa do alvo', () => {
    expect(medalha({ ...base, treinos: 3 }, 'cinco')).toMatchObject({ atual: 3, alvo: 5, unidade: 'treinos', conquistada: false })
    expect(medalha({ ...base, treinos: 99 }, 'cinco')).toMatchObject({ atual: 5, alvo: 5, conquistada: true })
    expect(medalha({ ...base, semanasSeguidas: 2 }, 'quatro-semanas')).toMatchObject({ atual: 2, alvo: 4, unidade: 'semanas' })
    expect(medalha({ ...base, recordes: 2 }, 'cinco-recordes')).toMatchObject({ atual: 2, alvo: 5, unidade: 'recordes' })
  })

  it('os identificadores das medalhas são únicos', () => {
    const ids = calcularMedalhas(base).map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('calcularResumo', () => {
  const hoje = '2026-12-01'

  it('sem treinos: tudo a zero, nível 1', () => {
    const r = calcularResumo([], 2, hoje, hoje)
    expect(r.streak).toBe(0)
    expect(r.xp).toBe(0)
    expect(r.progresso.nivel.numero).toBe(1)
    expect(r.totalTreinos).toBe(0)
    expect(r.treinoDeHoje).toBeUndefined()
    expect(r.medalhas.every((m) => !m.conquistada)).toBe(true)
  })

  it('um treino de hoje com 4 exercícios: 50 + 20 XP e a primeira medalha', () => {
    const r = calcularResumo([treino(hoje, 4)], 2, hoje, hoje)
    expect(r.xp).toBe(70)
    expect(r.streak).toBe(1)
    expect(r.treinoDeHoje?.exercicios).toBe(4)
    expect(r.medalhas.find((m) => m.id === 'primeiro')?.conquistada).toBe(true)
  })

  it('a meta da semana cumprida dá o bónus de XP e a semana perfeita', () => {
    const r = calcularResumo([treino('2026-12-01', 2), treino('2026-12-03', 2)], 2, '2026-12-03', '2026-12-01')
    expect(r.xp).toBe(2 * 50 + 4 * 5 + 20)
    expect(r.semanaAtual.estado).toBe('cumprida')
    expect(r.medalhas.find((m) => m.id === 'semana-perfeita')?.conquistada).toBe(true)
  })

  it('o nível sobe com o XP', () => {
    // 3 treinos com 6 exercícios cada, em 2 semanas cumpridas: 150 + 90 + 40 = 280 → nível 2
    const treinos = [
      treino('2026-11-17', 6), treino('2026-11-19', 6),
      treino('2026-11-24', 6), treino('2026-11-26', 6),
    ]
    const r = calcularResumo(treinos, 2, '2026-12-01', '2026-11-16')
    expect(r.xp).toBe(4 * 50 + 24 * 5 + 2 * 20)
    expect(r.progresso.nivel.numero).toBe(3)
  })

  it('ignora treinos de datas futuras em tudo (XP, total e medalhas)', () => {
    const r = calcularResumo([treino(hoje, 1), treino('2026-12-02', 5)], 2, hoje, hoje)
    expect(r.totalTreinos).toBe(1)
    expect(r.xp).toBe(50 + 5)
  })

  it('sem o histórico de cargas, os recordes ficam desconhecidos (null) e as medalhas de recordes não aparecem', () => {
    const r = calcularResumo([treino(hoje, 1)], 2, hoje, hoje)
    expect(r.recordes).toBeNull()
    expect(r.medalhas.some((m) => m.id === 'recorde')).toBe(false)
  })

  it('com o histórico de cargas, calcula os recordes e abre a medalha', () => {
    const cargas = [
      { exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 },
      { exercicioKey: 'supino-plano', data: '2026-11-26', pesoKg: 62.5, reps: 8 },
    ]
    const r = calcularResumo([treino('2026-11-24', 1), treino('2026-11-26', 1)], 2, hoje, '2026-11-20', cargas)
    expect(r.recordes).toHaveLength(1)
    expect(r.medalhas.find((m) => m.id === 'recorde')?.conquistada).toBe(true)
    expect(r.medalhas.find((m) => m.id === 'cinco-recordes')?.conquistada).toBe(false)
  })

  it('cargas de datas futuras não contam', () => {
    const cargas = [
      { exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 },
      { exercicioKey: 'supino-plano', data: '2026-12-05', pesoKg: 100, reps: 8 },
    ]
    expect(calcularResumo([treino('2026-11-24', 1)], 2, hoje, '2026-11-20', cargas).recordes).toEqual([])
  })

  it('traz as últimas 8 semanas para o gráfico, com a atual em último', () => {
    const r = calcularResumo([treino('2026-11-24', 1), treino('2026-11-26', 1), treino(hoje, 1)], 2, hoje, '2026-11-20')
    expect(r.semanas).toHaveLength(8)
    expect(r.semanas[7]).toEqual({ inicio: '2026-11-30', feitos: 1, emCurso: true, pausada: false, meta: 2 })
    expect(r.semanas[6]).toEqual({ inicio: '2026-11-23', feitos: 2, emCurso: false, pausada: false, meta: 2 })
  })

  it('o XP é consistente com o streak: calcula-se tudo a partir dos mesmos treinos', () => {
    const treinos = [treino('2026-11-24', 3), treino('2026-11-26', 3), treino(hoje, 3)]
    const r = calcularResumo(treinos, 2, hoje, '2026-11-20')
    expect(r.xp).toBe(3 * 50 + 9 * 5 + r.semanasCumpridas * 20)
    expect(r.streak).toBe(3)
  })
})
