import { describe, expect, it } from 'vitest'
import { calcularRecordes, melhorCarga } from './recordes'
import type { PontoHistorico } from './tipos'

const p = (exercicioKey: string, data: string, pesoKg: number, reps = 8): PontoHistorico => ({
  exercicioKey,
  data,
  pesoKg,
  reps,
})

describe('calcularRecordes', () => {
  it('sem histórico não há recordes', () => {
    expect(calcularRecordes([])).toEqual([])
  })

  it('a primeira vez num exercício não é recorde, só o ponto de partida', () => {
    expect(calcularRecordes([p('supino', '2026-11-10', 60)])).toEqual([])
  })

  it('mais carga do que em todos os treinos anteriores é recorde', () => {
    const r = calcularRecordes([p('supino', '2026-11-10', 60), p('supino', '2026-11-17', 65, 6)])
    expect(r).toEqual([{ exercicioKey: 'supino', data: '2026-11-17', pesoKg: 65, reps: 6, anteriorKg: 60 }])
  })

  it('igualar a carga não é recorde', () => {
    expect(calcularRecordes([p('supino', '2026-11-10', 60), p('supino', '2026-11-17', 60)])).toEqual([])
  })

  it('descer a carga não é recorde, e o recorde a bater continua a ser o máximo de sempre', () => {
    const r = calcularRecordes([
      p('supino', '2026-11-10', 70),
      p('supino', '2026-11-17', 60),
      p('supino', '2026-11-24', 65), // abaixo do máximo (70): não conta
      p('supino', '2026-12-01', 72.5),
    ])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ data: '2026-12-01', pesoKg: 72.5, anteriorKg: 70 })
  })

  it('subir várias vezes seguidas dá um recorde de cada vez', () => {
    const r = calcularRecordes([
      p('supino', '2026-11-10', 60),
      p('supino', '2026-11-17', 62.5),
      p('supino', '2026-11-24', 65),
    ])
    expect(r.map((x) => x.pesoKg)).toEqual([65, 62.5]) // o mais recente primeiro
    expect(r.map((x) => x.anteriorKg)).toEqual([62.5, 60])
  })

  it('cada exercício tem o seu próprio recorde', () => {
    const r = calcularRecordes([
      p('supino', '2026-11-10', 60),
      p('agachamento', '2026-11-10', 100),
      p('supino', '2026-11-17', 62.5),
      p('agachamento', '2026-11-17', 90),
    ])
    expect(r.map((x) => x.exercicioKey)).toEqual(['supino'])
  })

  it('séries sem carga (peso do corpo, tempo) não contam', () => {
    expect(calcularRecordes([p('flexoes', '2026-11-10', 0, 10), p('flexoes', '2026-11-17', 0, 20)])).toEqual([])
  })

  it('não importa a ordem em que os pontos chegam', () => {
    const r = calcularRecordes([p('supino', '2026-11-17', 65), p('supino', '2026-11-10', 60)])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ data: '2026-11-17', anteriorKg: 60 })
  })

  it('várias linhas do mesmo dia contam como um treino só (fica a mais pesada)', () => {
    const r = calcularRecordes([
      p('supino', '2026-11-10', 60),
      p('supino', '2026-11-17', 62.5, 8),
      p('supino', '2026-11-17', 65, 5),
    ])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ pesoKg: 65, reps: 5, anteriorKg: 60 })
  })

  it('ordena do mais recente para o mais antigo, e por exercício no mesmo dia', () => {
    const r = calcularRecordes([
      p('b', '2026-11-10', 10),
      p('a', '2026-11-10', 10),
      p('b', '2026-11-17', 12),
      p('a', '2026-11-17', 12),
      p('a', '2026-11-24', 14),
    ])
    expect(r.map((x) => `${x.exercicioKey}@${x.data}`)).toEqual(['a@2026-11-24', 'a@2026-11-17', 'b@2026-11-17'])
  })

  it('não altera os dados de entrada', () => {
    const entrada = [p('supino', '2026-11-17', 65), p('supino', '2026-11-10', 60)]
    const copia = structuredClone(entrada)
    calcularRecordes(entrada)
    expect(entrada).toEqual(copia)
  })

  it('ignora cargas inválidas (NaN, negativas)', () => {
    expect(calcularRecordes([p('s', '2026-11-10', 60), p('s', '2026-11-17', Number.NaN), p('s', '2026-11-24', -5)])).toEqual([])
  })
})

describe('melhorCarga', () => {
  it('é a maior carga de sempre num exercício, e a data em que apareceu pela primeira vez', () => {
    const pontos = [p('supino', '2026-11-10', 60), p('supino', '2026-11-17', 70), p('supino', '2026-11-24', 70), p('x', '2026-11-24', 200)]
    expect(melhorCarga(pontos, 'supino')).toEqual({ pesoKg: 70, data: '2026-11-17' })
  })

  it('é null se nunca houve carga', () => {
    expect(melhorCarga([p('flexoes', '2026-11-10', 0, 10)], 'flexoes')).toBeNull()
    expect(melhorCarga([], 'supino')).toBeNull()
  })
})
