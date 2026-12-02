/* Geometria 3D mínima para o boneco: vetores e cinemática inversa de dois ossos. Sem bibliotecas. */

/** x = para a frente do boneco, y = para cima, z = para a direita do boneco. Unidades: metros. */
export type V3 = { x: number; y: number; z: number }

export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z })
export const soma = (a: V3, b: V3): V3 => v3(a.x + b.x, a.y + b.y, a.z + b.z)
export const sub = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z)
export const mul = (a: V3, k: number): V3 => v3(a.x * k, a.y * k, a.z * k)
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a: V3, b: V3): V3 => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
export const norma = (a: V3): number => Math.hypot(a.x, a.y, a.z)
export const unitario = (a: V3): V3 => {
  const n = norma(a)
  return n < 1e-9 ? v3(0, 0, 0) : mul(a, 1 / n)
}
export const radianos = (graus: number): number => (graus * Math.PI) / 180
export const limitar = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x))

/** Roda um vetor à volta de um eixo unitário (fórmula de Rodrigues). */
export function rodar(vetor: V3, eixo: V3, angulo: number): V3 {
  const c = Math.cos(angulo)
  const s = Math.sin(angulo)
  return soma(soma(mul(vetor, c), mul(cross(eixo, vetor), s)), mul(eixo, dot(eixo, vetor) * (1 - c)))
}

/**
 * Dois ossos (ex.: coxa e canela) que vão da raiz até ao alvo. Devolve a articulação do meio (joelho/cotovelo)
 * e a ponta. Se o alvo estiver longe de mais, a ponta fica no máximo alcance (o osso nunca estica).
 * O "polo" diz para que lado a articulação do meio se dobra.
 */
export function doisOssos(raiz: V3, alvo: V3, l1: number, l2: number, polo: V3): { junta: V3; ponta: V3 } {
  const d = sub(alvo, raiz)
  const bruta = norma(d)
  const dn = bruta > 1e-6 ? mul(d, 1 / bruta) : v3(0, -1, 0)
  const dist = limitar(bruta, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.999)
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))

  let p = sub(polo, mul(dn, dot(polo, dn)))
  if (norma(p) < 1e-4) {
    const alternativa = [v3(0, 0, 1), v3(1, 0, 0), v3(0, 1, 0)]
    for (const c of alternativa) {
      p = sub(c, mul(dn, dot(c, dn)))
      if (norma(p) > 1e-4) break
    }
  }
  p = unitario(p)
  return { junta: soma(raiz, soma(mul(dn, a), mul(p, h))), ponta: soma(raiz, mul(dn, dist)) }
}
