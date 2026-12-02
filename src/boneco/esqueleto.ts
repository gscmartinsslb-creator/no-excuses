import { doisOssos, mul, radianos, rodar, soma, sub, unitario, v3, type V3 } from './geometria'
import type { Lado, Membro, MembroResolvido, Pose, PoseResolvida } from './tipos'

/** Medidas do boneco, em metros (um adulto médio). Nunca mudam: só os ângulos mudam. */
export const MEDIDAS = {
  coxa: 0.45,
  canela: 0.43,
  braco: 0.3,
  antebraco: 0.27,
  tronco: 0.5,
  pescoco: 0.07,
  cabeca: 0.1,
  ombro: 0.19,
  anca: 0.1,
  /** Altura do tornozelo acima do chão quando o pé está assente. */
  tornozelo: 0.07,
  peFrente: 0.15,
  peTras: 0.05,
} as const

const POLO_PERNA = [1, 0, 0] as const
const POLO_BRACO = [0, -1, 0.3] as const

export type Juntas = {
  pelve: V3
  pescoco: V3
  cabeca: V3
  /** Fim do pescoço, onde começa a cabeça. */
  topoPescoco: V3
  ombro: Record<Lado, V3>
  cotovelo: Record<Lado, V3>
  mao: Record<Lado, V3>
  anca: Record<Lado, V3>
  joelho: Record<Lado, V3>
  tornozelo: Record<Lado, V3>
  calcanhar: Record<Lado, V3>
  biqueira: Record<Lado, V3>
}

const sinal = (lado: Lado): number => (lado === 'd' ? 1 : -1)

/** Preenche o que falta de um membro com os valores por omissão. */
export function resolverMembro(m: Membro, tipo: 'perna' | 'braco'): MembroResolvido {
  const ref = m.ref ?? (tipo === 'perna' ? 'mundo' : 'raiz')
  const zPorOmissao = ref === 'raiz' ? 0 : tipo === 'perna' ? MEDIDAS.anca : MEDIDAS.ombro
  return {
    x: m.x,
    y: m.y,
    z: m.z ?? zPorOmissao,
    ref,
    polo: m.polo ?? (tipo === 'perna' ? POLO_PERNA : POLO_BRACO),
  }
}

function escolher(lado: Membro | undefined, comum: Membro | undefined): Membro {
  const m = lado ?? comum
  if (!m) throw new Error('Pose sem perna ou sem braço')
  return m
}

/** Uma pose escrita à mão passa a ter os quatro membros e todos os valores. */
export function resolverPose(p: Pose): PoseResolvida {
  return {
    pelve: p.pelve,
    tronco: p.tronco,
    pescoco: p.pescoco ?? 0,
    rolagem: p.rolagem ?? 0,
    pe: p.pe ?? null,
    pernaE: resolverMembro(escolher(p.pernaE, p.perna), 'perna'),
    pernaD: resolverMembro(escolher(p.pernaD, p.perna), 'perna'),
    bracoE: resolverMembro(escolher(p.bracoE, p.braco), 'braco'),
    bracoD: resolverMembro(escolher(p.bracoD, p.braco), 'braco'),
  }
}

function alvoDoMembro(m: MembroResolvido, raiz: V3, lado: Lado): V3 {
  const s = sinal(lado)
  return m.ref === 'mundo' ? v3(m.x, m.y, m.z * s) : soma(raiz, v3(m.x, m.y, m.z * s))
}

function poloDoMembro(m: MembroResolvido, lado: Lado): V3 {
  return v3(m.polo[0], m.polo[1], m.polo[2] * sinal(lado))
}

/** Do conjunto de ângulos e posições de uma pose até à posição de cada articulação, em 3D. */
export function construir(p: PoseResolvida): Juntas {
  const pelve = v3(p.pelve[0], p.pelve[1], 0)
  const t = radianos(p.tronco)
  const coluna = v3(Math.sin(t), Math.cos(t), 0)
  const lateral = rodar(v3(0, 0, 1), coluna, radianos(p.rolagem))
  const pescoco = soma(pelve, mul(coluna, MEDIDAS.tronco))
  const h = radianos(p.tronco + p.pescoco)
  const cabecaDir = v3(Math.sin(h), Math.cos(h), 0)
  const topoPescoco = soma(pescoco, mul(cabecaDir, MEDIDAS.pescoco))
  const cabeca = soma(topoPescoco, mul(cabecaDir, MEDIDAS.cabeca))

  const lados: Lado[] = ['e', 'd']
  const ombro = {} as Record<Lado, V3>
  const cotovelo = {} as Record<Lado, V3>
  const mao = {} as Record<Lado, V3>
  const anca = {} as Record<Lado, V3>
  const joelho = {} as Record<Lado, V3>
  const tornozelo = {} as Record<Lado, V3>
  const calcanhar = {} as Record<Lado, V3>
  const biqueira = {} as Record<Lado, V3>

  for (const lado of lados) {
    const s = sinal(lado)
    ombro[lado] = soma(sub(pescoco, mul(coluna, 0.04)), mul(lateral, MEDIDAS.ombro * s))
    anca[lado] = soma(pelve, mul(lateral, MEDIDAS.anca * s))

    const braco = lado === 'e' ? p.bracoE : p.bracoD
    const bracoOssos = doisOssos(
      ombro[lado],
      alvoDoMembro(braco, ombro[lado], lado),
      MEDIDAS.braco,
      MEDIDAS.antebraco,
      poloDoMembro(braco, lado),
    )
    cotovelo[lado] = bracoOssos.junta
    mao[lado] = bracoOssos.ponta

    const perna = lado === 'e' ? p.pernaE : p.pernaD
    const pernaOssos = doisOssos(
      anca[lado],
      alvoDoMembro(perna, anca[lado], lado),
      MEDIDAS.coxa,
      MEDIDAS.canela,
      poloDoMembro(perna, lado),
    )
    joelho[lado] = pernaOssos.junta
    tornozelo[lado] = pernaOssos.ponta

    // O pé: assente no chão quando o tornozelo está baixo; senão fica a 90° da canela. Ou o ângulo escolhido.
    let direcaoPe: V3
    if (p.pe !== null) {
      const a = radianos(p.pe)
      direcaoPe = v3(Math.cos(a), Math.sin(a), 0)
    } else if (tornozelo[lado].y < 0.14) {
      direcaoPe = v3(1, 0, 0)
    } else {
      const canela = unitario(sub(tornozelo[lado], joelho[lado]))
      direcaoPe = unitario(v3(-canela.y, canela.x, 0))
    }
    calcanhar[lado] = sub(tornozelo[lado], mul(direcaoPe, MEDIDAS.peTras))
    biqueira[lado] = soma(tornozelo[lado], mul(direcaoPe, MEDIDAS.peFrente))
  }

  return { pelve, pescoco, topoPescoco, cabeca, ombro, cotovelo, mao, anca, joelho, tornozelo, calcanhar, biqueira }
}
