import { describe, expect, it } from 'vitest'
import { rascunhoDasRespostas } from './rascunhoAtual'
import { validarPasso, PASSOS } from './rascunho'

const RESPOSTAS = {
  objetivo: 'forca',
  nivel: 'intermedio',
  diasPorSemana: 2,
  equipamento: 'ginasio',
  duracaoMin: 60,
  corpo: null,
} as const

describe('rascunhoDasRespostas (mudar o plano começa com as respostas atuais)', () => {
  it('as respostas guardadas passam todos os passos do questionário', () => {
    const r = rascunhoDasRespostas(RESPOSTAS, [2, 4])
    expect(r.objetivo).toBe('forca')
    expect(r.diasSemana).toEqual([2, 4])
    for (const passo of PASSOS) expect(validarPasso(passo, r)).toBeNull()
  })

  it('sem dados do corpo, o passo do corpo vem saltado', () => {
    expect(rascunhoDasRespostas(RESPOSTAS, [2, 4]).corpo.saltar).toBe(true)
  })

  it('com dados do corpo, vêm preenchidos mas o consentimento tem de ser dado outra vez (nunca vem marcado)', () => {
    const r = rascunhoDasRespostas({ ...RESPOSTAS, corpo: { idade: 30, alturaCm: 180, pesoKg: 80.5, sexo: 'masculino' } }, [2, 4])
    expect(r.corpo).toEqual({ saltar: false, idade: '30', altura: '180', peso: '80,5', sexo: 'masculino', consentimento: false })
    expect(validarPasso('corpo', r)).not.toBeNull()
  })

  it('os dias vêm ordenados', () => {
    expect(rascunhoDasRespostas(RESPOSTAS, [4, 2]).diasSemana).toEqual([2, 4])
  })
})
