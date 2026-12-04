import { describe, expect, it } from 'vitest'
import { alimentosRecentes } from './recentes'
import type { AlimentoRegistado } from './tipos'

let n = 0
const reg = (nome: string, gramas: number | null, calorias: number, proteinaG: number, data = '2026-12-01'): AlimentoRegistado => ({
  id: `c${++n}`,
  data,
  refeicao: 'almoco',
  nome,
  gramas,
  calorias,
  proteinaG,
})

describe('alimentosRecentes', () => {
  it('fica o registo mais recente de cada alimento (sem diferenciar maiúsculas, acentos e espaços)', () => {
    const r = alimentosRecentes([reg('Arroz ', 200, 260, 5), reg('arroz', 150, 195, 4), reg('Açúcar', 10, 40, 0), reg('acucar', 5, 20, 0)])
    expect(r).toEqual([
      { nome: 'Arroz', gramas: 200, calorias: 260, proteinaG: 5 },
      { nome: 'Açúcar', gramas: 10, calorias: 40, proteinaG: 0 },
    ])
  })

  it('no máximo 8', () => {
    const muitos = Array.from({ length: 12 }, (_, i) => reg(`Alimento ${i}`, 100, 100, 1))
    expect(alimentosRecentes(muitos)).toHaveLength(8)
    expect(alimentosRecentes(muitos)[0]!.nome).toBe('Alimento 0')
  })

  it('sem registos não há recentes', () => {
    expect(alimentosRecentes([])).toEqual([])
  })
})
