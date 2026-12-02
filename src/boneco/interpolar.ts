import { resolverPose } from './esqueleto'
import type { Animacao, MembroResolvido, PoseResolvida } from './tipos'

const entre = (a: number, b: number, t: number): number => a + (b - a) * t

function membroEntre(a: MembroResolvido, b: MembroResolvido, t: number): MembroResolvido {
  return {
    x: entre(a.x, b.x, t),
    y: entre(a.y, b.y, t),
    z: entre(a.z, b.z, t),
    // O sistema de coordenadas não se mistura: usa o da pose mais próxima.
    ref: t < 0.5 ? a.ref : b.ref,
    polo: [entre(a.polo[0], b.polo[0], t), entre(a.polo[1], b.polo[1], t), entre(a.polo[2], b.polo[2], t)],
  }
}

/** Mistura duas poses: t = 0 é a primeira, t = 1 é a segunda. */
export function misturar(a: PoseResolvida, b: PoseResolvida, t: number): PoseResolvida {
  return {
    pelve: [entre(a.pelve[0], b.pelve[0], t), entre(a.pelve[1], b.pelve[1], t)],
    tronco: entre(a.tronco, b.tronco, t),
    pescoco: entre(a.pescoco, b.pescoco, t),
    rolagem: entre(a.rolagem, b.rolagem, t),
    pe: a.pe !== null && b.pe !== null ? entre(a.pe, b.pe, t) : t < 0.5 ? a.pe : b.pe,
    pernaE: membroEntre(a.pernaE, b.pernaE, t),
    pernaD: membroEntre(a.pernaD, b.pernaD, t),
    bracoE: membroEntre(a.bracoE, b.bracoE, t),
    bracoD: membroEntre(a.bracoD, b.bracoD, t),
  }
}

/** Arranque e chegada suaves; o corpo pára um instante em cada ponta do movimento. */
export function suavizar(u: number): number {
  const parado = 0.12
  const x = Math.min(1, Math.max(0, (u - parado) / (1 - 2 * parado)))
  return x * x * (3 - 2 * x)
}

/**
 * A pose da animação num dado instante. A animação repete-se em ciclo: com duas poses vai e volta;
 * com mais, passa por todas e regressa à primeira.
 */
export function poseNoInstante(animacao: Animacao, segundos: number): PoseResolvida {
  const n = animacao.chaves.length
  const porPassagem = animacao.segundos ?? 1.4
  const ciclo = n * porPassagem
  const dentro = ((segundos % ciclo) + ciclo) % ciclo
  const posicao = dentro / porPassagem
  const i = Math.min(n - 1, Math.floor(posicao))
  const de = animacao.chaves[i]
  const para = animacao.chaves[(i + 1) % n]
  if (!de || !para) throw new Error(`Animação sem poses: ${animacao.id}`)
  return misturar(resolverPose(de), resolverPose(para), suavizar(posicao - i))
}
