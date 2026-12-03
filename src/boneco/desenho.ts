import { MEDIDAS, type Juntas } from './esqueleto'
import { mul, norma, radianos, soma, sub, unitario, v3, type V3 } from './geometria'
import type { Adereco, Lado } from './tipos'

/* Do esqueleto 3D para formas 2D prontas a desenhar em SVG (projeção ortográfica, com câmara que roda). */

export const TELA = { largura: 320, altura: 255, escala: 105, chao: 226 } as const

export type Camara = {
  /** 0 = visto de lado, 90 = visto de frente. */
  yaw: number
  /** Inclinação da câmara: positivo = vê um pouco de cima. */
  pitch?: number
}

export type Primitiva =
  | { tipo: 'linha'; x1: number; y1: number; x2: number; y2: number; largura: number; cor: string; prof: number }
  | { tipo: 'circulo'; cx: number; cy: number; r: number; cor: string; prof: number }
  | { tipo: 'poligono'; pontos: string; cor: string; contorno: string; prof: number }

const COR = {
  direita: 'var(--b-direita)',
  esquerda: 'var(--b-esquerda)',
  tronco: 'var(--b-tronco)',
  cabeca: 'var(--b-cabeca)',
  chao: 'var(--b-chao)',
  chaoBorda: 'var(--b-chao-borda)',
  banco: 'var(--b-banco)',
  bancoBorda: 'var(--b-banco-borda)',
  ferro: 'var(--b-ferro)',
  placa: 'var(--b-placa)',
  cabo: 'var(--b-cabo)',
} as const

const LARGURA = { tronco: 17, anca: 11, ombro: 11, coxa: 13, canela: 10, braco: 9, antebraco: 7.5, pe: 6 } as const

function projetar(p: V3, camara: Camara, centroX: number): { x: number; y: number; d: number } {
  const yaw = radianos(camara.yaw)
  const pitch = radianos(camara.pitch ?? 12)
  const u = p.x * Math.cos(yaw) - p.z * Math.sin(yaw)
  const profundidade = p.z * Math.cos(yaw) + p.x * Math.sin(yaw)
  const v = p.y * Math.cos(pitch) - profundidade * Math.sin(pitch)
  return {
    x: TELA.largura / 2 + (u - centroX) * TELA.escala,
    y: TELA.chao - v * TELA.escala,
    d: profundidade * Math.cos(pitch) + p.y * Math.sin(pitch),
  }
}

/** Todas as formas do boneco e do material, já ordenadas de trás para a frente. */
export function desenhar(juntas: Juntas, adereco: readonly Adereco[], camara: Camara, centroX = 0): Primitiva[] {
  const formas: Primitiva[] = []
  const P = (p: V3) => projetar(p, camara, centroX)

  function linha(a: V3, b: V3, largura: number, cor: string, folga = 0) {
    const pa = P(a)
    const pb = P(b)
    formas.push({
      tipo: 'linha',
      x1: pa.x,
      y1: pa.y,
      x2: pb.x,
      y2: pb.y,
      largura,
      cor,
      prof: (pa.d + pb.d) / 2 + folga,
    })
  }
  function circulo(c: V3, r: number, cor: string, folga = 0) {
    const pc = P(c)
    formas.push({ tipo: 'circulo', cx: pc.x, cy: pc.y, r, cor, prof: pc.d + folga })
  }
  function poligono(cantos: V3[], cor: string, contorno: string, folga = 0) {
    const ps = cantos.map(P)
    formas.push({
      tipo: 'poligono',
      pontos: ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      cor,
      contorno,
      prof: ps.reduce((s, p) => s + p.d, 0) / ps.length + folga,
    })
  }

  // Chão: tudo o resto fica por cima.
  poligono(
    [v3(-1.15 + centroX, 0, -0.6), v3(1.15 + centroX, 0, -0.6), v3(1.15 + centroX, 0, 0.6), v3(-1.15 + centroX, 0, 0.6)],
    COR.chao,
    COR.chaoBorda,
    -1000,
  )

  // Material primeiro (o corpo desenha-se por cima quando está à frente).
  for (const a of adereco) {
    if (a.tipo === 'banco') {
      const w = (a.largura ?? 0.32) / 2
      const [x1, y1] = a.de
      const [x2, y2] = a.ate
      if (a.pernas !== false) {
        for (const [x, y] of [a.de, a.ate] as const) {
          if (y > 0.05) linha(v3(x, 0, 0), v3(x, y, 0), 5, COR.bancoBorda, -0.05)
        }
      }
      poligono([v3(x1, y1, -w), v3(x2, y2, -w), v3(x2, y2, w), v3(x1, y1, w)], COR.banco, COR.bancoBorda, -0.02)
    } else if (a.tipo === 'paralelas') {
      for (const z of [-0.25, 0.25]) {
        for (const dx of [-0.4, 0.4]) linha(v3(a.x + dx, 0, z), v3(a.x + dx, a.y, z), 3, COR.bancoBorda, -0.02)
        linha(v3(a.x - 0.4, a.y, z), v3(a.x + 0.4, a.y, z), 4, COR.placa)
      }
    } else if (a.tipo === 'barraFixa') {
      for (const s of [-0.6, 0.6]) linha(v3(a.x, 0, s), v3(a.x, a.y, s), 3, COR.bancoBorda, -0.02)
      linha(v3(a.x, a.y, -0.6), v3(a.x, a.y, 0.6), 4, COR.placa)
    }
  }

  for (const a of adereco) {
    if (a.tipo === 'plataforma') {
      const x = (juntas.biqueira.e.x + juntas.biqueira.d.x) / 2 + 0.07
      const y = (juntas.tornozelo.e.y + juntas.tornozelo.d.y) / 2
      poligono([v3(x, y - 0.28, -0.24), v3(x, y + 0.28, -0.24), v3(x, y + 0.28, 0.24), v3(x, y - 0.28, 0.24)], COR.banco, COR.bancoBorda, -0.02)
    }
  }

  // Corpo.
  const lados: Lado[] = ['e', 'd']
  const cor = (l: Lado) => (l === 'd' ? COR.direita : COR.esquerda)

  linha(juntas.pelve, juntas.pescoco, LARGURA.tronco, COR.tronco)
  linha(juntas.ombro.e, juntas.ombro.d, LARGURA.ombro, COR.tronco, 0.01)
  linha(juntas.anca.e, juntas.anca.d, LARGURA.anca, COR.tronco, 0.01)
  linha(juntas.pescoco, juntas.topoPescoco, 6, COR.tronco)
  circulo(juntas.cabeca, MEDIDAS.cabeca * TELA.escala, COR.cabeca, 0.02)

  for (const l of lados) {
    linha(juntas.anca[l], juntas.joelho[l], LARGURA.coxa, cor(l))
    linha(juntas.joelho[l], juntas.tornozelo[l], LARGURA.canela, cor(l))
    linha(juntas.calcanhar[l], juntas.biqueira[l], LARGURA.pe, cor(l))
    linha(juntas.ombro[l], juntas.cotovelo[l], LARGURA.braco, cor(l))
    linha(juntas.cotovelo[l], juntas.mao[l], LARGURA.antebraco, cor(l))
    circulo(juntas.joelho[l], 5.5, cor(l), 0.02)
    circulo(juntas.cotovelo[l], 4.5, cor(l), 0.02)
    circulo(juntas.mao[l], 4.5, cor(l), 0.03)
  }

  // Material seguro nas mãos (por cima das mãos).
  for (const a of adereco) {
    if (a.tipo === 'barra') {
      const e = juntas.mao.e
      const d = juntas.mao.d
      const meio = mul(soma(e, d), 0.5)
      const eixo = norma(sub(d, e)) > 1e-4 ? unitario(sub(d, e)) : v3(0, 0, 1)
      const metade = norma(sub(d, e)) / 2 + 0.25
      const ponta1 = sub(meio, mul(eixo, metade))
      const ponta2 = soma(meio, mul(eixo, metade))
      linha(ponta1, ponta2, 3.5, COR.ferro, 0.05)
      if (a.placas !== false) {
        circulo(ponta1, 11, COR.placa, 0.05)
        circulo(ponta2, 11, COR.placa, 0.05)
      }
    } else if (a.tipo === 'halteres') {
      for (const l of a.lado ? [a.lado] : lados) {
        linha(sub(juntas.mao[l], v3(0, 0, 0.07)), soma(juntas.mao[l], v3(0, 0, 0.07)), 6, COR.ferro, 0.05)
        circulo(sub(juntas.mao[l], v3(0, 0, 0.08)), 6, COR.placa, 0.05)
        circulo(soma(juntas.mao[l], v3(0, 0, 0.08)), 6, COR.placa, 0.05)
      }
    } else if (a.tipo === 'cabo') {
      for (const l of lados) linha(juntas.mao[l], v3(a.x, a.y, 0), 1.5, COR.cabo, -0.01)
      circulo(v3(a.x, a.y, 0), 4, COR.cabo, -0.01)
    }
  }

  return formas.sort((a, b) => a.prof - b.prof)
}
