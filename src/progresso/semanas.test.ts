import { describe, expect, it } from 'vitest'
import { treinosPorSemana } from './semanas'

describe('treinosPorSemana', () => {
  // 2026-12-01 é uma terça-feira; a semana começa a 2026-11-30.
  const hoje = '2026-12-01'

  it('devolve sempre 8 semanas por omissão, da mais antiga para a atual', () => {
    const s = treinosPorSemana([], hoje)
    expect(s).toHaveLength(8)
    expect(s[0]?.inicio).toBe('2026-10-12')
    expect(s[7]).toEqual({ inicio: '2026-11-30', feitos: 0, emCurso: true, pausada: false })
    expect(s.filter((x) => x.emCurso)).toHaveLength(1)
  })

  it('conta os treinos de cada semana (segunda a domingo)', () => {
    const s = treinosPorSemana(['2026-11-23', '2026-11-29', '2026-11-30', '2026-12-01'], hoje)
    expect(s[6]).toMatchObject({ inicio: '2026-11-23', feitos: 2 }) // segunda e domingo da mesma semana
    expect(s[7]).toMatchObject({ inicio: '2026-11-30', feitos: 2 })
  })

  it('um dia repetido conta uma vez', () => {
    expect(treinosPorSemana(['2026-12-01', '2026-12-01'], hoje)[7]?.feitos).toBe(1)
  })

  it('ignora datas futuras e semanas fora da janela', () => {
    const s = treinosPorSemana(['2026-12-05', '2025-01-01'], hoje)
    expect(s.every((x) => x.feitos === 0)).toBe(true)
  })

  it('aceita outro número de semanas', () => {
    expect(treinosPorSemana([], hoje, 4)).toHaveLength(4)
  })

  it('funciona na mudança de ano', () => {
    const s = treinosPorSemana(['2026-12-29', '2027-01-02'], '2027-01-05', 3)
    expect(s.map((x) => x.inicio)).toEqual(['2026-12-21', '2026-12-28', '2027-01-04'])
    expect(s[1]?.feitos).toBe(2)
  })
})

describe('treinosPorSemana com pausas', () => {
  it('marca as semanas pausadas', () => {
    const s = treinosPorSemana([], '2026-12-01', 8, ['2026-11-18'])
    expect(s.filter((x) => x.pausada).map((x) => x.inicio)).toEqual(['2026-11-16'])
  })
})

describe('treinosPorSemana com o dia de arranque', () => {
  it('marca como anteriores as semanas inteiras antes do arranque (a semana do arranque não)', () => {
    // 2026-11-25 é quarta-feira: a semana do arranque começa a 2026-11-23.
    const s = treinosPorSemana([], '2026-12-01', 4, [], undefined, '2026-11-25')
    expect(s.map((x) => x.inicio)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'])
    expect(s.map((x) => x.anterior === true)).toEqual([true, true, false, false])
  })

  it('sem arranque nenhuma semana é anterior', () => {
    expect(treinosPorSemana([], '2026-12-01', 4).some((x) => x.anterior)).toBe(false)
  })
})

describe('treinosPorSemana com a meta de cada semana', () => {
  it('cada semana leva a meta que tinha (para o gráfico pintar bem quem mudou de plano)', () => {
    const metaDe = (segunda: string) => (segunda < '2026-11-30' ? 2 : 3)
    const r = treinosPorSemana(['2026-11-24', '2026-11-26'], '2026-12-01', 2, [], metaDe)
    expect(r.map((s) => s.meta)).toEqual([2, 3])
  })
})
