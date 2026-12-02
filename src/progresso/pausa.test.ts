import { describe, expect, it } from 'vitest'
import { estadoDaPausa } from './pausa'

// 2026-12-01 é terça-feira; a semana começa a 2026-11-30.
describe('estadoDaPausa', () => {
  it('sem pausas está disponível', () => {
    expect(estadoDaPausa([], '2026-12-01')).toEqual({ tipo: 'disponivel' })
  })
  it('a semana em curso pausada', () => {
    expect(estadoDaPausa(['2026-11-30'], '2026-12-04')).toEqual({ tipo: 'em-pausa' })
  })
  it('uma pausa há menos de 8 semanas bloqueia e diz quando volta a ser possível', () => {
    // pausa a 2026-10-19: +56 dias = 2026-12-14
    expect(estadoDaPausa(['2026-10-19'], '2026-12-01')).toEqual({ tipo: 'indisponivel', podesEm: '2026-12-14' })
  })
  it('passadas 8 semanas já se pode outra vez', () => {
    expect(estadoDaPausa(['2026-10-05'], '2026-11-30')).toEqual({ tipo: 'disponivel' })
    expect(estadoDaPausa(['2026-10-05'], '2026-12-01')).toEqual({ tipo: 'disponivel' })
  })
})
