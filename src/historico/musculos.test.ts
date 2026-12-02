import { describe, expect, it } from 'vitest'
import { resumoPorMusculo } from './musculos'

// 2026-12-02 é quarta-feira: a semana começa a 2026-11-30.
describe('resumoPorMusculo', () => {
  it('separa esta semana da passada e ordena pelo que mais se treinou', () => {
    const r = resumoPorMusculo(
      [
        { semana: '2026-11-23', grupo: 'peito', series: 9 },
        { semana: '2026-11-30', grupo: 'peito', series: 6 },
        { semana: '2026-11-30', grupo: 'costas', series: 8 },
        { semana: '2026-11-23', grupo: 'gemeos', series: 3 },
      ],
      '2026-12-02',
    )
    expect(r.map((l) => [l.grupo, l.estaSemana, l.semanaPassada])).toEqual([
      ['costas', 8, 0],
      ['peito', 6, 9],
      ['gemeos', 0, 3],
    ])
    expect(r[0]?.nome).toBe('Costas')
  })

  it('ignora semanas mais antigas e soma linhas repetidas', () => {
    const r = resumoPorMusculo(
      [
        { semana: '2026-11-16', grupo: 'peito', series: 20 },
        { semana: '2026-11-30', grupo: 'ombros', series: 2 },
        { semana: '2026-11-30', grupo: 'ombros', series: 3 },
      ],
      '2026-12-02',
    )
    expect(r).toHaveLength(1)
    expect(r[0]?.estaSemana).toBe(5)
  })

  it('sem séries devolve lista vazia', () => {
    expect(resumoPorMusculo([], '2026-12-02')).toEqual([])
  })
})
