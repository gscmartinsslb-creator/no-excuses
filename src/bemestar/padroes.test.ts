import { describe, expect, it } from 'vitest'
import { calcularPadroes, MINIMO_DE_DIAS } from './padroes'
import type { RegistoDiario, RegistoSono } from './tipos'

const dia = (n: number) => `2026-11-${String(n).padStart(2, '0')}`
const diario = (n: number, energia: number, humor = 3): RegistoDiario => ({ data: dia(n), energia, humor, nota: null })
const sono = (n: number, minutos: number): RegistoSono => ({ data: dia(n), deitou: '23:00', acordou: '07:00', minutos, qualidade: 3 })

describe('calcularPadroes', () => {
  it('sem registos não compara nada e diz o que falta', () => {
    const r = calcularPadroes([], [], [])
    expect(r.padroes).toEqual([])
    expect(r.falta).toContain(`${MINIMO_DE_DIAS} dias`)
  })

  it('com poucos dias em algum dos grupos não compara (evita conclusões a partir de ruído)', () => {
    const d = [diario(1, 5), diario(2, 5), diario(3, 5), diario(4, 2), diario(5, 2), diario(6, 2), diario(7, 2)]
    // só 3 dias de treino
    const r = calcularPadroes([], d, [dia(1), dia(2), dia(3)])
    expect(r.padroes).toEqual([])
    expect(r.falta).not.toBeNull()
  })

  it('energia e humor em dias de treino contra os outros, com as contagens', () => {
    const d = [
      diario(1, 5, 4), diario(2, 4, 4), diario(3, 5, 5), diario(4, 4, 4), // treino
      diario(5, 3, 3), diario(6, 2, 3), diario(7, 3, 2), diario(8, 2, 3), // sem treino
    ]
    const r = calcularPadroes([], d, [dia(1), dia(2), dia(3), dia(4)])
    const energia = r.padroes.find((p) => p.id === 'energia-treino')!
    expect(energia.texto).toBe(
      'A tua energia média nos dias de treino: 4,5 de 5 (4 dias). Nos outros dias: 2,5 de 5 (4 dias). É mais alta nos dias de treino.',
    )
    const humor = r.padroes.find((p) => p.id === 'humor-treino')!
    expect(humor.texto).toContain('4,3 de 5')
    expect(humor.texto).toContain('2,8 de 5')
    expect(r.falta).toBeNull()
  })

  it('diferença pequena é «parecida»', () => {
    const d = [diario(1, 4), diario(2, 4), diario(3, 4), diario(4, 4), diario(5, 4), diario(6, 4), diario(7, 4), diario(8, 4)]
    const r = calcularPadroes([], d, [dia(1), dia(2), dia(3), dia(4)])
    expect(r.padroes[0]!.texto).toContain('É parecida nos dois casos.')
  })

  it('pode ser mais baixa nos dias de treino (não assume nada)', () => {
    const d = [diario(1, 2), diario(2, 2), diario(3, 2), diario(4, 2), diario(5, 5), diario(6, 5), diario(7, 5), diario(8, 5)]
    const r = calcularPadroes([], d, [dia(1), dia(2), dia(3), dia(4)])
    expect(r.padroes[0]!.texto).toContain('É mais baixa nos dias de treino.')
  })

  it('energia depois de noites longas e curtas junta o sono com o diário do mesmo dia', () => {
    const s = [sono(1, 480), sono(2, 450), sono(3, 500), sono(4, 420), sono(5, 360), sono(6, 330), sono(7, 300), sono(8, 380)]
    const d = [diario(1, 5), diario(2, 4), diario(3, 5), diario(4, 4), diario(5, 2), diario(6, 3), diario(7, 2), diario(8, 3)]
    const r = calcularPadroes(s, d, [])
    const p = r.padroes.find((x) => x.id === 'energia-sono')!
    expect(p.texto).toBe(
      'A tua energia média depois de dormires 7 horas ou mais: 4,5 de 5 (4 dias). Depois de noites mais curtas: 2,5 de 5 (4 dias). É mais alta depois de dormires 7 horas ou mais.',
    )
  })

  it('noites sem diário nesse dia não entram na comparação do sono', () => {
    const s = [sono(1, 480), sono(2, 480), sono(3, 480), sono(4, 480), sono(5, 300), sono(6, 300), sono(7, 300), sono(8, 300)]
    const d = [diario(1, 5), diario(2, 5), diario(3, 5), diario(4, 5), diario(5, 2), diario(6, 2)] // só 2 noites curtas com diário
    expect(calcularPadroes(s, d, []).padroes.find((x) => x.id === 'energia-sono')).toBeUndefined()
  })

  it('datas de treino futuras ou sem diário não contam', () => {
    const d = [diario(1, 5), diario(2, 5), diario(3, 5), diario(4, 5), diario(5, 2), diario(6, 2), diario(7, 2), diario(8, 2)]
    const r = calcularPadroes([], d, [dia(1), dia(2), dia(3), dia(4), dia(20), dia(21)])
    expect(r.padroes[0]!.texto).toContain('(4 dias)')
  })
})
