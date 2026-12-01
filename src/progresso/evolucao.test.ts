import { describe, expect, it } from 'vitest'
import { evolucaoDoExercicio } from './evolucao'
import type { Recorde } from './recordes'
import type { PontoHistorico } from './tipos'

const p = (data: string, pesoKg: number, reps = 8): PontoHistorico => ({ exercicioKey: 'supino', data, pesoKg, reps })

describe('evolucaoDoExercicio', () => {
  it('com menos de 2 treinos não há gráfico', () => {
    expect(evolucaoDoExercicio([], null, false)).toBeNull()
    expect(evolucaoDoExercicio([p('2026-11-10', 60)], null, false)).toBeNull()
  })

  it('com carga, mostra a carga ao longo do tempo', () => {
    const e = evolucaoDoExercicio([p('2026-11-10', 60), p('2026-11-17', 62.5)], null, false)
    expect(e?.unidade).toBe('kg')
    expect(e?.pontos.map((x) => x.valor)).toEqual([60, 62.5])
    expect(e?.descricao).toBe('Carga: de 60 kg para 62,5 kg em 2 treinos.')
  })

  it('ordena por data mesmo que cheguem desordenados', () => {
    const e = evolucaoDoExercicio([p('2026-11-17', 62.5), p('2026-11-10', 60)], null, false)
    expect(e?.pontos.map((x) => x.data)).toEqual(['2026-11-10', '2026-11-17'])
  })

  it('assinala os pontos que foram recordes', () => {
    const recordes: Recorde[] = [{ exercicioKey: 'supino', data: '2026-11-17', pesoKg: 62.5, reps: 8, anteriorKg: 60 }]
    const e = evolucaoDoExercicio([p('2026-11-10', 60), p('2026-11-17', 62.5)], recordes, false)
    expect(e?.pontos.map((x) => x.recorde)).toEqual([false, true])
  })

  it('sem carga, mostra repetições', () => {
    const e = evolucaoDoExercicio([p('2026-11-10', 0, 10), p('2026-11-17', 0, 14)], null, false)
    expect(e?.unidade).toBe('rep.')
    expect(e?.pontos.map((x) => x.valor)).toEqual([10, 14])
    expect(e?.descricao).toBe('Repetições: de 10 para 14 em 2 treinos.')
  })

  it('sem carga e em segundos, mostra o tempo', () => {
    const e = evolucaoDoExercicio([p('2026-11-10', 0, 30), p('2026-11-17', 0, 45)], null, true)
    expect(e?.unidade).toBe('s')
    expect(e?.descricao).toBe('Tempo: de 30 s para 45 s em 2 treinos.')
  })

  it('se só houve carga uma vez (o resto sem carga), não mistura as unidades: sem gráfico', () => {
    expect(evolucaoDoExercicio([p('2026-11-10', 0, 10), p('2026-11-17', 5, 10)], null, false)).toBeNull()
  })

  it('ignora os treinos sem carga quando há pelo menos 2 com carga', () => {
    const e = evolucaoDoExercicio([p('2026-11-03', 0, 10), p('2026-11-10', 60), p('2026-11-17', 65)], null, false)
    expect(e?.pontos).toHaveLength(2)
  })
})
