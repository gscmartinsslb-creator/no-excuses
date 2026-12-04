import { describe, expect, it } from 'vitest'
import { MAX_SUGESTAO, MIN_SUGESTAO, validarSugestao } from './validar'

describe('validarSugestao', () => {
  it('pede pelo menos 10 caracteres (sem contar os espaços nas pontas)', () => {
    expect(MIN_SUGESTAO).toBe(10)
    expect(validarSugestao('123456789')).toMatch(/pelo menos 10/)
    expect(validarSugestao('   ok ok ok!!   ')).toBeNull() // 10 depois de tirar os espaços
  })

  it('no máximo 2000', () => {
    expect(MAX_SUGESTAO).toBe(2000)
    expect(validarSugestao('a'.repeat(2000))).toBeNull()
    expect(validarSugestao('a'.repeat(2001))).toMatch(/2000/)
  })
})
