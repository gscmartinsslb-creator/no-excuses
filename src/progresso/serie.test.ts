import { describe, expect, it } from 'vitest'
import { validarSerie } from './serie'

describe('validarSerie', () => {
  it('aceita carga e repetições normais', () => {
    expect(validarSerie('60', '8', false)).toEqual({ ok: true, reps: 8, pesoKg: 60 })
  })

  it('aceita vírgula decimal e arredonda a 2 casas', () => {
    expect(validarSerie('62,5', '8', false)).toEqual({ ok: true, reps: 8, pesoKg: 62.5 })
    expect(validarSerie('62.555', '8', false)).toEqual({ ok: true, reps: 8, pesoKg: 62.56 })
  })

  it('aceita carga 0 (peso do corpo)', () => {
    expect(validarSerie('0', '15', false)).toEqual({ ok: true, reps: 15, pesoKg: 0 })
  })

  it('exige repetições', () => {
    const r = validarSerie('60', '', false)
    expect(r).toEqual({ ok: false, erro: 'Escreve as repetições.' })
  })

  it('recusa repetições que não são inteiros entre 1 e 1000', () => {
    for (const mau of ['0', '-3', '8,5', 'oito', '1001', '1e2']) {
      expect(validarSerie('60', mau, false).ok, mau).toBe(false)
    }
    expect(validarSerie('60', '1', false).ok).toBe(true)
    expect(validarSerie('60', '1000', false).ok).toBe(true)
  })

  it('exige carga nos exercícios com peso', () => {
    const r = validarSerie('', '8', false)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toMatch(/usa 0/)
  })

  it('dispensa a carga nos exercícios de peso corporal', () => {
    expect(validarSerie('', '12', true)).toEqual({ ok: true, reps: 12, pesoKg: 0 })
  })

  it('recusa cargas inválidas', () => {
    for (const mau of ['-5', 'abc', '1000,5', '5kg']) {
      expect(validarSerie(mau, '8', false).ok, mau).toBe(false)
    }
    expect(validarSerie('1000', '8', false).ok).toBe(true)
  })

  it('nos exercícios medidos em segundos fala em segundos', () => {
    expect(validarSerie('', '', true, true)).toEqual({ ok: false, erro: 'Escreve os segundos.' })
    const r = validarSerie('', '0', true, true)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toMatch(/^Os segundos têm de ser/)
  })

  it('ignora espaços à volta', () => {
    expect(validarSerie(' 60 ', ' 8 ', false)).toEqual({ ok: true, reps: 8, pesoKg: 60 })
  })
})
