import { describe, expect, it } from 'vitest'
import {
  validarConfirmacao,
  validarConvite,
  validarEmail,
  validarNome,
  validarSenha,
  validarSenhaDeEntrada,
} from './validacao'

describe('validarEmail', () => {
  it('aceita emails normais, mesmo com espaços à volta', () => {
    expect(validarEmail('ana@exemplo.pt')).toBeNull()
    expect(validarEmail('  ana.silva+gym@sub.exemplo.com  ')).toBeNull()
  })

  it('recusa vazio e formatos errados', () => {
    expect(validarEmail('')).not.toBeNull()
    expect(validarEmail('   ')).not.toBeNull()
    expect(validarEmail('ana')).not.toBeNull()
    expect(validarEmail('ana@')).not.toBeNull()
    expect(validarEmail('ana@exemplo')).not.toBeNull()
    expect(validarEmail('ana @exemplo.pt')).not.toBeNull()
    expect(validarEmail('@exemplo.pt')).not.toBeNull()
  })
})

describe('validarSenha', () => {
  it('exige pelo menos 8 caracteres', () => {
    expect(validarSenha('1234567')).not.toBeNull()
    expect(validarSenha('12345678')).toBeNull()
  })

  it('recusa vazia', () => {
    expect(validarSenha('')).not.toBeNull()
  })

  it('recusa mais de 72 bytes (limite do sistema de palavras-passe)', () => {
    expect(validarSenha('a'.repeat(72))).toBeNull()
    expect(validarSenha('a'.repeat(73))).not.toBeNull()
    // 40 letras com acento ocupam 80 bytes, mesmo sendo só 40 caracteres
    expect(validarSenha('ã'.repeat(40))).not.toBeNull()
  })
})

describe('validarSenhaDeEntrada', () => {
  it('só exige que não esteja vazia', () => {
    expect(validarSenhaDeEntrada('')).not.toBeNull()
    expect(validarSenhaDeEntrada('x')).toBeNull()
  })
})

describe('validarNome', () => {
  it('exige entre 1 e 60 caracteres (ignorando espaços nas pontas)', () => {
    expect(validarNome('')).not.toBeNull()
    expect(validarNome('   ')).not.toBeNull()
    expect(validarNome(' Ana ')).toBeNull()
    expect(validarNome('a'.repeat(60))).toBeNull()
    expect(validarNome('a'.repeat(61))).not.toBeNull()
  })
})

describe('validarConvite', () => {
  it('exige pelo menos 6 caracteres', () => {
    expect(validarConvite('')).not.toBeNull()
    expect(validarConvite('abc12')).not.toBeNull()
    expect(validarConvite(' abc123 ')).toBeNull()
  })
})

describe('validarConfirmacao', () => {
  it('exige que as duas palavras-passe coincidam', () => {
    expect(validarConfirmacao('segredo123', '')).not.toBeNull()
    expect(validarConfirmacao('segredo123', 'segredo124')).not.toBeNull()
    expect(validarConfirmacao('segredo123', 'segredo123')).toBeNull()
  })
})
