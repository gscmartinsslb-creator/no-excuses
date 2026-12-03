import { describe, expect, it } from 'vitest'
import { problemaNasDatas, ultimoDiaDoMes } from './datas'

describe('ultimoDiaDoMes', () => {
  it('trata meses de 28, 29, 30 e 31 dias e o fim do ano', () => {
    expect(ultimoDiaDoMes('2026-02-10')).toBe('2026-02-28')
    expect(ultimoDiaDoMes('2028-02-01')).toBe('2028-02-29')
    expect(ultimoDiaDoMes('2026-04-30')).toBe('2026-04-30')
    expect(ultimoDiaDoMes('2026-12-03')).toBe('2026-12-31')
    expect(ultimoDiaDoMes('2026-01-31')).toBe('2026-01-31')
  })
})

describe('problemaNasDatas', () => {
  const hoje = '2026-12-03'
  it('aceita datas dentro das regras do servidor', () => {
    expect(problemaNasDatas(hoje, '2026-12-03', '2026-12-31')).toBeNull()
    expect(problemaNasDatas(hoje, '2026-12-03', '2026-12-03')).toBeNull()
    expect(problemaNasDatas(hoje, '2027-01-03', '2027-03-05')).toBeNull() // 31 dias depois, 62 dias de duração
  })
  it('recusa o que o servidor recusaria', () => {
    expect(problemaNasDatas(hoje, '', '2026-12-31')).toMatch(/Escolhe/)
    expect(problemaNasDatas(hoje, '2026-12-02', '2026-12-31')).toMatch(/passado/)
    expect(problemaNasDatas(hoje, '2027-01-04', '2027-01-10')).toMatch(/31 dias/)
    expect(problemaNasDatas(hoje, '2026-12-10', '2026-12-09')).toMatch(/depois/)
    expect(problemaNasDatas(hoje, '2026-12-03', '2027-02-03')).toMatch(/62 dias/)
  })
})
