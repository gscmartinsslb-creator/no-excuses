import type { AlimentoRegistado, Refeicao } from './tipos'

export type Totais = { calorias: number; proteinaG: number }

/** Soma das calorias e da proteína (a proteína arredondada a 1 casa para não mostrar 46.500000001). */
export function somar(itens: readonly Pick<AlimentoRegistado, 'calorias' | 'proteinaG'>[]): Totais {
  const calorias = itens.reduce((t, i) => t + i.calorias, 0)
  const proteina = itens.reduce((t, i) => t + i.proteinaG, 0)
  return { calorias, proteinaG: Math.round(proteina * 10) / 10 }
}

export function daRefeicao(itens: readonly AlimentoRegistado[], refeicao: Refeicao): AlimentoRegistado[] {
  return itens.filter((i) => i.refeicao === refeicao)
}
