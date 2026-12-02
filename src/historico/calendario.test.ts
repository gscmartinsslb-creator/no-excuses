import { describe, expect, it } from 'vitest'
import { compararMeses, mesDaData, mudarMes, nomeDoDia, nomeDoMes, semanasDoMes } from './calendario'

describe('semanasDoMes', () => {
  it('dezembro de 2026 começa a uma terça e acaba a uma quinta', () => {
    const semanas = semanasDoMes({ ano: 2026, mes: 12 })
    expect(semanas).toHaveLength(5)
    expect(semanas.every((s) => s.length === 7)).toBe(true)
    expect(semanas[0]?.[0]).toEqual({ data: '2026-11-30', doMes: false })
    expect(semanas[0]?.[1]).toEqual({ data: '2026-12-01', doMes: true })
    expect(semanas[4]?.[3]).toEqual({ data: '2026-12-31', doMes: true })
    expect(semanas[4]?.[4]).toEqual({ data: '2027-01-01', doMes: false })
  })

  it('um mês que começa a uma segunda não tem dias de enchimento no início', () => {
    const semanas = semanasDoMes({ ano: 2026, mes: 6 })
    expect(semanas[0]?.[0]).toEqual({ data: '2026-06-01', doMes: true })
  })

  it('fevereiro de 2027 (28 dias, começa a uma segunda) cabe em 4 semanas', () => {
    expect(semanasDoMes({ ano: 2027, mes: 2 })).toHaveLength(4)
  })

  it('cada dia do mês aparece uma vez', () => {
    const dias = semanasDoMes({ ano: 2028, mes: 2 })
      .flat()
      .filter((c) => c.doMes)
    expect(dias).toHaveLength(29)
    expect(new Set(dias.map((d) => d.data)).size).toBe(29)
  })
})

describe('meses', () => {
  it('mudarMes passa de ano', () => {
    expect(mudarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 })
    expect(mudarMes({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 })
    expect(mudarMes({ ano: 2026, mes: 5 }, -17)).toEqual({ ano: 2024, mes: 12 })
  })
  it('mesDaData e compararMeses', () => {
    expect(mesDaData('2026-12-02')).toEqual({ ano: 2026, mes: 12 })
    expect(compararMeses({ ano: 2026, mes: 11 }, { ano: 2026, mes: 12 })).toBeLessThan(0)
    expect(compararMeses({ ano: 2027, mes: 1 }, { ano: 2026, mes: 12 })).toBeGreaterThan(0)
  })
  it('nomes em português', () => {
    expect(nomeDoMes({ ano: 2026, mes: 12 })).toBe('dezembro de 2026')
    expect(nomeDoDia('2026-12-02')).toMatch(/quarta-feira/)
  })
})
