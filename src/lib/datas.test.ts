import { describe, expect, it } from 'vitest'
import { dataIsoLisboa, diaIsoDaSemana, diasEntre, eDataIso, segundaDaSemana, somarDias } from './datas'

describe('eDataIso', () => {
  it('aceita datas reais', () => {
    expect(eDataIso('2026-12-01')).toBe(true)
    expect(eDataIso('2028-02-29')).toBe(true) // ano bissexto
  })

  it('recusa datas impossíveis e formatos errados', () => {
    for (const mau of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-12-32', '2026-1-1', '01-12-2026', '', 'hoje', '2026-12-01T10:00']) {
      expect(eDataIso(mau), mau).toBe(false)
    }
  })
})

describe('somarDias e diasEntre', () => {
  it('atravessa meses e anos', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2027-01-01', -1)).toBe('2026-12-31')
    expect(somarDias('2026-02-28', 1)).toBe('2026-03-01')
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('não é afetada pela mudança de hora', () => {
    // Mudança de hora na Europa: 29 de março de 2026 (domingo).
    expect(somarDias('2026-03-28', 1)).toBe('2026-03-29')
    expect(somarDias('2026-03-29', 1)).toBe('2026-03-30')
    expect(diasEntre('2026-03-28', '2026-03-30')).toBe(2)
    expect(diasEntre('2026-10-24', '2026-10-26')).toBe(2) // mudança de hora de outubro
  })

  it('diasEntre devolve valores negativos para datas anteriores', () => {
    expect(diasEntre('2026-12-05', '2026-12-01')).toBe(-4)
    expect(diasEntre('2026-12-01', '2026-12-01')).toBe(0)
  })

  it('recusa datas inválidas', () => {
    expect(() => somarDias('lixo', 1)).toThrow(/inválida/)
    expect(() => diasEntre('2026-02-30', '2026-03-01')).toThrow()
  })
})

describe('diaIsoDaSemana', () => {
  it('segunda é 1 e domingo é 7', () => {
    expect(diaIsoDaSemana('2026-11-30')).toBe(1) // segunda
    expect(diaIsoDaSemana('2026-12-01')).toBe(2) // terça
    expect(diaIsoDaSemana('2026-12-06')).toBe(7) // domingo
  })
})

describe('segundaDaSemana', () => {
  it('devolve a segunda-feira da semana', () => {
    expect(segundaDaSemana('2026-11-30')).toBe('2026-11-30')
    expect(segundaDaSemana('2026-12-01')).toBe('2026-11-30')
    expect(segundaDaSemana('2026-12-06')).toBe('2026-11-30') // domingo ainda é da mesma semana
    expect(segundaDaSemana('2026-12-07')).toBe('2026-12-07')
  })

  it('funciona na viragem do ano', () => {
    expect(segundaDaSemana('2027-01-01')).toBe('2026-12-28')
  })
})

describe('dataIsoLisboa', () => {
  it('usa a data de Lisboa, não a de UTC (verão: UTC+1)', () => {
    // 23:30 UTC de 14 de julho = 00:30 de 15 de julho em Lisboa
    expect(dataIsoLisboa(new Date('2026-07-14T23:30:00Z'))).toBe('2026-07-15')
  })

  it('no inverno Lisboa coincide com UTC', () => {
    expect(dataIsoLisboa(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-01')
    expect(dataIsoLisboa(new Date('2026-12-01T00:30:00Z'))).toBe('2026-12-01')
  })

  it('devolve sempre o formato AAAA-MM-DD', () => {
    expect(dataIsoLisboa(new Date('2026-01-05T12:00:00Z'))).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
