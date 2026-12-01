import { describe, expect, it } from 'vitest'
import { progressoDeXp } from './niveis'

describe('progressoDeXp', () => {
  it('começa no nível 1 com 0 XP', () => {
    const p = progressoDeXp(0)
    expect(p.nivel.numero).toBe(1)
    expect(p.xpNoNivel).toBe(0)
    expect(p.xpParaProximo).toBe(100)
  })

  it('99 XP ainda é nível 1; 100 XP passa ao nível 2', () => {
    expect(progressoDeXp(99).nivel.numero).toBe(1)
    const p = progressoDeXp(100)
    expect(p.nivel.numero).toBe(2)
    expect(p.xpNoNivel).toBe(0)
    expect(p.xpParaProximo).toBe(200)
  })

  it('calcula o progresso dentro do nível', () => {
    const p = progressoDeXp(140)
    expect(p.nivel.nome).toBe('Disciplinado')
    expect(p.xpNoNivel).toBe(40)
    expect(p.xpParaProximo).toBe(200)
  })

  it('no nível máximo já não há próximo nível', () => {
    const p = progressoDeXp(5000)
    expect(p.nivel.numero).toBe(5)
    expect(p.xpParaProximo).toBeNull()
  })

  it('XP negativo ou decimal não parte nada', () => {
    expect(progressoDeXp(-50).xpNoNivel).toBe(0)
    expect(progressoDeXp(149.9).xpNoNivel).toBe(49)
  })
})
