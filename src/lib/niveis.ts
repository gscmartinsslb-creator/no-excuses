export type Nivel = {
  numero: number
  nome: string
  /** XP necessário para entrar neste nível. */
  minimo: number
}

export const NIVEIS: readonly Nivel[] = [
  { numero: 1, nome: 'Iniciado', minimo: 0 },
  { numero: 2, nome: 'Disciplinado', minimo: 100 },
  { numero: 3, nome: 'Imparável', minimo: 300 },
  { numero: 4, nome: 'Inabalável', minimo: 600 },
  { numero: 5, nome: 'Lendário', minimo: 1000 },
]

export type ProgressoNivel = {
  nivel: Nivel
  /** XP ganho dentro do nível atual. */
  xpNoNivel: number
  /** XP total necessário para passar ao nível seguinte (null no nível máximo). */
  xpParaProximo: number | null
}

/** Calcula o nível a partir do XP total. O XP nunca fica negativo. */
export function progressoDeXp(xpTotal: number): ProgressoNivel {
  const xp = Math.max(0, Math.floor(xpTotal))
  let atual: Nivel = NIVEIS[0] as Nivel
  for (const nivel of NIVEIS) {
    if (xp >= nivel.minimo) {
      atual = nivel
    }
  }
  const seguinte = NIVEIS.find((n) => n.numero === atual.numero + 1)
  return {
    nivel: atual,
    xpNoNivel: xp - atual.minimo,
    xpParaProximo: seguinte ? seguinte.minimo - atual.minimo : null,
  }
}
