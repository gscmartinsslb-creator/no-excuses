import { describe, expect, it } from 'vitest'
import { chaveDia, nomeCompleto, proximoDia } from './dias'

describe('chaveDia', () => {
  it('devolve o dia da semana certo', () => {
    expect(chaveDia(new Date('2026-12-01T12:00:00Z'))).toBe('terça')
    expect(chaveDia(new Date('2026-12-03T12:00:00Z'))).toBe('quinta')
    expect(chaveDia(new Date('2026-12-05T12:00:00Z'))).toBe('sábado')
    expect(chaveDia(new Date('2026-12-06T12:00:00Z'))).toBe('domingo')
  })

  it('usa a hora de Lisboa, não a de UTC (verão: UTC+1)', () => {
    // 23:30 UTC de terça = 00:30 de quarta em Lisboa
    expect(chaveDia(new Date('2026-07-14T23:30:00Z'))).toBe('quarta')
  })

  it('no inverno Lisboa coincide com UTC', () => {
    expect(chaveDia(new Date('2026-12-01T23:30:00Z'))).toBe('terça')
  })
})

describe('nomeCompleto', () => {
  it('acrescenta "-feira" só aos dias úteis', () => {
    expect(nomeCompleto('terça')).toBe('Terça-feira')
    expect(nomeCompleto('sexta')).toBe('Sexta-feira')
    expect(nomeCompleto('sábado')).toBe('Sábado')
    expect(nomeCompleto('domingo')).toBe('Domingo')
  })
})

describe('proximoDia', () => {
  const soTerçaEQuinta = (d: string) => d === 'terça' || d === 'quinta'

  it('encontra o próximo dia com treino', () => {
    expect(proximoDia('segunda', soTerçaEQuinta)).toBe('terça')
    expect(proximoDia('terça', soTerçaEQuinta)).toBe('quinta')
    expect(proximoDia('quarta', soTerçaEQuinta)).toBe('quinta')
  })

  it('volta ao início da semana quando é preciso', () => {
    expect(proximoDia('quinta', soTerçaEQuinta)).toBe('terça')
    expect(proximoDia('domingo', soTerçaEQuinta)).toBe('terça')
  })

  it('devolve null se nenhum dia tem treino', () => {
    expect(proximoDia('terça', () => false)).toBeNull()
  })
})
