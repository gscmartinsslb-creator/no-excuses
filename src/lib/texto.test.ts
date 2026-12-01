import { describe, expect, it } from 'vitest'
import { textoStreak, textoTreinos } from './texto'

describe('textos no singular e no plural', () => {
  it('streak', () => {
    expect(textoStreak(0)).toBe('0 treinos seguidos')
    expect(textoStreak(1)).toBe('1 treino seguido')
    expect(textoStreak(3)).toBe('3 treinos seguidos')
  })

  it('treinos', () => {
    expect(textoTreinos(1)).toBe('1 treino')
    expect(textoTreinos(2)).toBe('2 treinos')
  })
})
