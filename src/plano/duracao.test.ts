import { describe, expect, it } from 'vitest'
import { minutosEstimados } from './duracao'

const nada = () => false

describe('minutosEstimados', () => {
  it('um treino sem exercícios não demora nada', () => {
    expect(minutosEstimados([], nada)).toBe(0)
  })

  it('soma execução, descansos entre séries e a troca de exercício', () => {
    // 4 séries × 40 s + 3 descansos × 150 s + 60 s de troca = 670 s
    const min = minutosEstimados([{ exercicioKey: 'x', series: 4, repsMax: 6, descansoSeg: 150 }], nada)
    expect(min).toBeCloseTo(670 / 60, 5)
  })

  it('não conta descanso depois da última série', () => {
    // 1 série: 40 s + 0 descansos + 60 s
    expect(minutosEstimados([{ exercicioKey: 'x', series: 1, repsMax: 10, descansoSeg: 600 }], nada)).toBeCloseTo(100 / 60, 5)
  })

  it('nos exercícios de tempo usa o próprio tempo em vez de 40 s', () => {
    // 3 séries × 45 s + 2 × 45 s + 60 s = 285 s
    const min = minutosEstimados([{ exercicioKey: 'prancha', series: 3, repsMax: 45, descansoSeg: 45 }], (k) => k === 'prancha')
    expect(min).toBeCloseTo(285 / 60, 5)
  })

  it('soma vários exercícios', () => {
    const um = { exercicioKey: 'a', series: 3, repsMax: 10, descansoSeg: 60 }
    expect(minutosEstimados([um, um], nada)).toBeCloseTo(2 * minutosEstimados([um], nada), 5)
  })
})
