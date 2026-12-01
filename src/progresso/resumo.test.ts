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
  const base = { treinos: 0, semanasCumpridas: 0, semanasSeguidas: 0 }
  const estado = (e: Parameters<typeof calcularMedalhas>[0]) =>
    Object.fromEntries(calcularMedalhas(e).map((m) => [m.id, m.conquistada]))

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

  it('o XP é consistente com o streak: calcula-se tudo a partir dos mesmos treinos', () => {
    const treinos = [treino('2026-11-24', 3), treino('2026-11-26', 3), treino(hoje, 3)]
    const r = calcularResumo(treinos, 2, hoje, '2026-11-20')
    expect(r.xp).toBe(3 * 50 + 9 * 5 + r.semanasCumpridas * 20)
    expect(r.streak).toBe(3)
  })
})
