/* Calculadora de discos: que discos pôr em cada lado da barra para chegar a uma carga total. */

export const DISCOS_KG: readonly number[] = [25, 20, 15, 10, 5, 2.5, 1.25]
export const BARRAS_KG: readonly number[] = [20, 15, 10]

export type PlanoDeDiscos =
  /** `lado` = discos de cada lado, do maior para o menor. `carregado` = o que a barra realmente leva. */
  | { tipo: 'ok'; barra: number; lado: number[]; carregado: number; falta: number }
  | { tipo: 'so-barra'; barra: number }
  | { tipo: 'menos-que-a-barra'; barra: number }

export function discosPorLado(total: number, barra = 20): PlanoDeDiscos {
  if (total < barra) return { tipo: 'menos-que-a-barra', barra }
  let resto = Math.round(((total - barra) / 2) * 1000) / 1000
  const lado: number[] = []
  for (const disco of DISCOS_KG) {
    while (resto + 1e-9 >= disco) {
      lado.push(disco)
      resto = Math.round((resto - disco) * 1000) / 1000
    }
  }
  if (lado.length === 0 && resto < 1e-9) return { tipo: 'so-barra', barra }
  const carregado = barra + 2 * lado.reduce((s, d) => s + d, 0)
  return { tipo: 'ok', barra, lado, carregado, falta: Math.round((total - carregado) * 100) / 100 }
}
