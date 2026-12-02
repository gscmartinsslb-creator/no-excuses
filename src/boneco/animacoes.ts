import { MEDIDAS } from './esqueleto'
import type { Adereco, Animacao, Membro, Pose } from './tipos'

/* As animações: poses-chave (as pontas de cada movimento) escritas à mão, uma vez por movimento.
   São ilustrações esquemáticas: dão uma ideia do gesto, não ensinam técnica. */

const TY = MEDIDAS.tornozelo
const PERNA_TODA = MEDIDAS.coxa + MEDIDAS.canela
/** Do tornozelo ao ombro com o corpo esticado. */
const CORPO_TODO = PERNA_TODA + MEDIDAS.tronco - 0.04
/** Altura da pélvis quando a pessoa está em pé. */
const EM_PE_Y = TY + PERNA_TODA

type Polo = readonly [number, number, number]
type Ponto = Pick<Membro, 'x' | 'y' | 'z'>

const BAIXO: Polo = [0, -1, 0.2]
const CIMA: Polo = [0, 1, 0]
const FRENTE: Polo = [1, 0, 0]

/** Posição da mão a partir do ombro: ângulo à frente (0 = para baixo, 90 = para a frente, 180 = para cima),
 *  abertura para fora e distância. */
function polar(frente: number, fora: number, r: number): Ponto {
  const a = (frente * Math.PI) / 180
  const b = (fora * Math.PI) / 180
  return { x: r * Math.sin(a) * Math.cos(b), y: -r * Math.cos(a) * Math.cos(b), z: r * Math.sin(b) }
}

/** Perna com o pé num ponto do mundo. */
const pe = (x: number, y: number = TY, z: number = 0.12, polo: Polo = FRENTE): Membro => ({ x, y, z, ref: 'mundo', polo })
/** Perna relativa à anca. */
const perna = (x: number, y: number, polo: Polo = FRENTE, z = 0): Membro => ({ x, y, z, ref: 'raiz', polo })
/** Braço relativo ao ombro. */
const braco = (p: Ponto, polo: Polo = BAIXO): Membro => ({ ...p, ref: 'raiz', polo })
/** Braço com a mão num ponto do mundo. */
const maoEm = (x: number, y: number, z: number, polo: Polo = BAIXO): Membro => ({ x, y, z, ref: 'mundo', polo })

const emPe = { pelve: [0, EM_PE_Y] as const, tronco: 0 }

/** Corpo em linha reta com os pés num ponto e o ombro a uma altura: devolve onde pôr a pélvis e o tronco. */
function linhaDoCorpo(tornozelo: readonly [number, number], ombroY: number) {
  const s = Math.max(-1, Math.min(1, (ombroY - tornozelo[1]) / CORPO_TODO))
  const t = Math.asin(s)
  return {
    pelve: [tornozelo[0] + PERNA_TODA * Math.cos(t), tornozelo[1] + PERNA_TODA * Math.sin(t)] as const,
    tronco: 90 - (t * 180) / Math.PI,
    ombroX: tornozelo[0] + CORPO_TODO * Math.cos(t),
  }
}

/** Banco, assento ou caixa. */
const banco = (de: readonly [number, number], ate: readonly [number, number], largura?: number, pernas?: boolean): Adereco => ({
  tipo: 'banco',
  de,
  ate,
  ...(largura === undefined ? {} : { largura }),
  ...(pernas === undefined ? {} : { pernas }),
})

/** Banco com encosto inclinado, por baixo de um tronco deitado para trás: encosto e assento ligados. */
function encosto(pelve: readonly [number, number], tronco: number): Adereco[] {
  const t = (tronco * Math.PI) / 180
  const dir = [Math.sin(t), Math.cos(t)] as const
  const n = [-Math.cos(t), Math.sin(t)] as const
  const d = 0.12
  const de = [pelve[0] + n[0] * d - dir[0] * 0.1, pelve[1] + n[1] * d - dir[1] * 0.1] as const
  const ate = [pelve[0] + n[0] * d + dir[0] * 0.75, pelve[1] + n[1] * d + dir[1] * 0.75] as const
  return [banco(de, ate, 0.32), banco([de[0] + 0.36, de[1]], de, 0.32)]
}

const assento = (x0 = -0.22, x1 = 0.26, y = 0.44): Adereco => banco([x0, y], [x1, y])
const costas = (x: number, y0: number, y1: number): Adereco => banco([x, y0], [x - 0.08, y1], 0.34, false)

const ANIMACOES_POR_ID: Record<string, Omit<Animacao, 'id'>> = {}
function criar(id: string, a: Omit<Animacao, 'id'>) {
  ANIMACOES_POR_ID[id] = a
}

/* ═══════════════════ Empurrar na horizontal ═══════════════════ */

function supinoDeitado(nome: string, adereco: readonly Adereco[], zCima = 0.28, zBaixo = 0.28): Omit<Animacao, 'id'> {
  const base = { tronco: -90, pelve: [0, 0.52] as const, perna: pe(0.45, TY, 0.14, CIMA) }
  return {
    nome,
    chaves: [
      { ...base, braco: maoEm(-0.5, 1.12, zCima, [0, -1, 0.5]) },
      { ...base, braco: maoEm(-0.5, 0.74, zBaixo, [0, -1, 0.7]) },
    ],
    adereco: [banco([-0.66, 0.4], [0.3, 0.4]), ...adereco],
    vista: 35,
    centroX: -0.1,
  }
}
criar('supino-barra', supinoDeitado('Supino com barra', [{ tipo: 'barra' }]))
criar('supino-halteres', supinoDeitado('Supino com halteres', [{ tipo: 'halteres' }], 0.2, 0.34))

{
  const P = [0, 0.5] as const
  const base = { pelve: P, tronco: -55, perna: pe(0.45, TY, 0.14, CIMA) }
  criar('supino-inclinado', {
    nome: 'Supino inclinado com halteres',
    chaves: [
      { ...base, braco: braco({ x: 0.2, y: 0.54, z: 0.12 }, [0, -1, 0.5]) },
      { ...base, braco: braco({ x: 0.1, y: 0.14, z: 0.3 }, [-0.4, -1, 0.9]) },
    ],
    adereco: [...encosto(P, -55), { tipo: 'halteres' }],
    vista: 35,
    centroX: -0.15,
  })
}

{
  const base = { pelve: [0, 0.57] as const, tronco: -4, perna: pe(0.42, TY, 0.14, FRENTE) }
  criar('press-maquina', {
    nome: 'Supino na máquina',
    chaves: [
      { ...base, braco: braco({ x: 0.14, y: -0.08, z: 0.14 }, [-0.3, -1, 0.7]) },
      { ...base, braco: braco({ x: 0.55, y: 0, z: 0.1 }, [0, -1, 0.3]) },
    ],
    adereco: [assento(-0.2, 0.26, 0.45), costas(-0.2, 0.45, 1.2)],
    vista: 35,
    centroX: 0.1,
  })
}

{
  const base = { tronco: -90, pelve: [0, 0.1] as const, perna: pe(0.5, TY, 0.14, CIMA) }
  criar('press-chao', {
    nome: 'Press no chão com halteres',
    chaves: [
      { ...base, braco: braco({ x: 0, y: 0.56, z: 0.1 }, CIMA) },
      { ...base, braco: braco({ x: 0, y: 0.2, z: 0.4 }, [0, -0.3, 1]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 35,
    centroX: -0.1,
  })
}

/** Flexões: as mãos ficam paradas e o corpo roda à volta dos pés. */
function flexoes(nome: string, maosY: number, pesY: number, z: number): Omit<Animacao, 'id'> {
  const tornozelo = [-1.3, TY + pesY] as const
  const alto = linhaDoCorpo(tornozelo, maosY + 0.6)
  const baixo = linhaDoCorpo(tornozelo, maosY + 0.24)
  const maos = maoEm(alto.ombroX, maosY + 0.03, z, [-1, 0.1, 0.8])
  const aderecos: Adereco[] = []
  if (maosY > 0) aderecos.push(banco([alto.ombroX - 0.25, maosY], [alto.ombroX + 0.25, maosY], 0.5))
  if (pesY > 0) aderecos.push(banco([tornozelo[0] - 0.3, pesY], [tornozelo[0] + 0.25, pesY], 0.5))
  return {
    nome,
    chaves: [
      { pelve: alto.pelve, tronco: alto.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: maos },
      { pelve: baixo.pelve, tronco: baixo.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: maos },
    ],
    adereco: aderecos,
    vista: 25,
    centroX: -0.6,
  }
}
criar('flexoes', flexoes('Flexões', 0, 0, 0.24))
criar('flexoes-inclinadas', flexoes('Flexões com as mãos elevadas', 0.45, 0, 0.24))
criar('flexoes-pes-elevados', flexoes('Flexões com os pés elevados', 0, 0.4, 0.24))
criar('flexoes-diamante', flexoes('Flexões com as mãos juntas', 0, 0, 0.05))

/* ═══════════════════ Isolamento do peito ═══════════════════ */

{
  const base = { pelve: [0, 0.57] as const, tronco: -3, perna: pe(0.42, TY, 0.14, FRENTE) }
  criar('fecho-peito', {
    nome: 'Fecho de peito na máquina',
    chaves: [
      { ...base, braco: braco({ x: 0.22, y: -0.02, z: 0.5 }, [0, -0.3, 1]) },
      { ...base, braco: braco({ x: 0.52, y: -0.02, z: 0.08 }, [0, -0.5, 0.6]) },
    ],
    adereco: [assento(-0.2, 0.26, 0.45), costas(-0.2, 0.45, 1.2)],
    vista: 65,
    centroX: 0.05,
  })
}

{
  const base = { pelve: [0, EM_PE_Y] as const, tronco: 8, pernaE: pe(0.18, TY, 0.12), pernaD: pe(-0.16, TY, 0.12) }
  criar('crucifixo-polia', {
    nome: 'Crucifixo na polia',
    chaves: [
      { ...base, braco: braco({ x: 0.2, y: 0.0, z: 0.5 }, [0, -0.3, 1]) },
      { ...base, braco: braco({ x: 0.52, y: -0.12, z: 0.06 }, [0, -0.6, 0.6]) },
    ],
    vista: 65,
  })
}

{
  const base = { tronco: -90, pelve: [0, 0.1] as const, perna: pe(0.5, TY, 0.14, CIMA) }
  criar('aberturas-chao', {
    nome: 'Aberturas no chão com halteres',
    chaves: [
      { ...base, braco: braco({ x: 0, y: 0.56, z: 0.04 }, CIMA) },
      { ...base, braco: braco({ x: 0, y: 0.06, z: 0.55 }, [0, 0.3, 1]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 65,
    centroX: -0.1,
  })
}

/* ═══════════════════ Puxar ═══════════════════ */

{
  const barra = { x: 0.1, y: 2.02 }
  const base = { tronco: 0, perna: perna(-0.32, -0.74, FRENTE, 0.1) }
  criar('barra-fixa', {
    nome: 'Elevações na barra fixa',
    chaves: [
      { ...base, pelve: [0, 1.0], braco: maoEm(barra.x, barra.y, 0.3, [0, -1, 0.9]) },
      { ...base, pelve: [0, 1.34], braco: maoEm(barra.x, barra.y, 0.3, [0, -1, 0.9]) },
    ],
    adereco: [{ tipo: 'barraFixa', ...barra }],
    vista: 40,
    segundos: 1.8,
  })
}

{
  const base = { pelve: [0, 0.52] as const, perna: pe(0.38, TY, 0.14, FRENTE) }
  criar('puxada', {
    nome: 'Puxada na polia alta',
    chaves: [
      { ...base, tronco: -2, braco: braco({ x: 0.08, y: 0.55, z: 0.32 }, [0, -1, 0.8]) },
      { ...base, tronco: -14, braco: braco({ x: 0.2, y: -0.08, z: 0.26 }, [-0.6, -1, 0.5]) },
    ],
    adereco: [assento(-0.22, 0.24, 0.45), { tipo: 'barra', placas: false }, { tipo: 'cabo', x: 0.15, y: 2.1 }],
    vista: 40,
    centroX: 0.1,
  })
}

{
  const pelve = [-0.4, 0.77] as const
  const base = { pelve, tronco: 55, perna: pe(0, TY, 0.14, FRENTE) }
  criar('remada-barra', {
    nome: 'Remada com barra',
    chaves: [
      { ...base, braco: braco({ x: 0.03, y: -0.56, z: 0.14 }, [-0.2, -1, 0.5]) },
      { ...base, braco: braco({ x: 0.1, y: -0.2, z: 0.16 }, [-1, 0.3, 0.5]) },
    ],
    adereco: [{ tipo: 'barra' }],
    vista: 30,
    centroX: -0.1,
  })
}

{
  const base = { pelve: [0, 0.52] as const, perna: pe(0.5, TY + 0.06, 0.14, [0.3, 1, 0]) }
  criar('remada-sentado', {
    nome: 'Remada sentado',
    chaves: [
      { ...base, tronco: 16, braco: braco({ x: 0.55, y: -0.14, z: 0.1 }, [0, -1, 0.3]) },
      { ...base, tronco: -6, braco: braco({ x: 0.1, y: -0.42, z: 0.16 }, [-1, -0.2, 0.4]) },
    ],
    adereco: [assento(-0.22, 0.24, 0.45), { tipo: 'cabo', x: 1.2, y: 0.45 }],
    vista: 40,
    centroX: 0.2,
  })
}

{
  const pelve = [-0.5, 0.86] as const
  const base = { pelve, tronco: 75, pernaE: pe(-0.5, TY, 0.12), pernaD: pe(-0.5, TY, 0.12) }
  criar('remada-unilateral', {
    nome: 'Remada com um halter',
    chaves: [
      { ...base, bracoE: braco({ x: 0.04, y: -0.5, z: 0.04 }, BAIXO), bracoD: braco({ x: 0.02, y: -0.55, z: 0.04 }) },
      { ...base, bracoE: braco({ x: 0.04, y: -0.5, z: 0.04 }, BAIXO), bracoD: braco({ x: 0.1, y: -0.18, z: 0.02 }, [-1, 0.5, 0.2]) },
    ],
    adereco: [banco([-0.35, 0.44], [0.3, 0.44], 0.3), { tipo: 'halteres', lado: 'd' }],
    vista: 50,
    centroX: -0.1,
  })
}

{
  const tornozelo = [-1.3, TY] as const
  const barraY = 1.02
  const alto = linhaDoCorpo(tornozelo, barraY - 0.56)
  const em_cima = linhaDoCorpo(tornozelo, barraY - 0.14)
  const mao = maoEm(alto.ombroX, barraY, 0.26, [-0.3, -1, 0.5])
  criar('remada-invertida', {
    nome: 'Remada invertida',
    chaves: [
      { pelve: alto.pelve, tronco: alto.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: mao },
      { pelve: em_cima.pelve, tronco: em_cima.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: mao },
    ],
    adereco: [{ tipo: 'barraFixa', x: alto.ombroX, y: barraY }],
    vista: 30,
    centroX: -0.6,
  })
}

{
  const base = { pelve: [0, EM_PE_Y] as const, tronco: 14, pernaE: pe(0.16, TY, 0.12), pernaD: pe(-0.16, TY, 0.12) }
  criar('pullover-polia', {
    nome: 'Pullover na polia',
    chaves: [
      { ...base, braco: braco(polar(150, 0.1, 0.57), CIMA) },
      { ...base, braco: braco(polar(12, 0.1, 0.57), CIMA) },
    ],
    adereco: [{ tipo: 'cabo', x: 0.25, y: 2.1 }],
    vista: 40,
  })
}

/** Deitado de barriga para baixo, a levantar bracosCima e pernas. */
function deBarrigaParaBaixo(nome: string, bracoBaixo: Ponto, bracoCima: Ponto, vista: number): Omit<Animacao, 'id'> {
  const pernas = (y: number) => perna(-0.84, y - 0.04, CIMA)
  return {
    nome,
    chaves: [
      { pelve: [-0.3, 0.12], tronco: 90, perna: pernas(0.1), braco: braco(bracoBaixo, CIMA) },
      { pelve: [-0.3, 0.14], tronco: 82, pescoco: -6, perna: pernas(0.3), braco: braco(bracoCima, CIMA) },
    ],
    vista,
    centroX: -0.1,
  }
}
criar('superman', deBarrigaParaBaixo('Superman', { x: 0.55, y: -0.04, z: 0.1 }, { x: 0.52, y: 0.2, z: 0.1 }, 45))
criar('elevacao-y', deBarrigaParaBaixo('Elevação em Y', { x: 0.4, y: -0.04, z: 0.34 }, { x: 0.4, y: 0.24, z: 0.34 }, 40))
criar('elevacao-t', deBarrigaParaBaixo('Elevação em T', { x: 0.0, y: -0.04, z: 0.56 }, { x: 0.0, y: 0.2, z: 0.54 }, 40))

/* ═══════════════════ Empurrar na vertical ═══════════════════ */

{
  const base = { ...emPe, pernaE: pe(0.04, TY, 0.12), pernaD: pe(0.04, TY, 0.12) }
  criar('press-ombros-barra', {
    nome: 'Press militar com barra',
    chaves: [
      { ...base, braco: braco({ x: 0.1, y: 0.06, z: 0.2 }, [0.6, -1, 0.3]) },
      { ...base, braco: braco({ x: 0.02, y: 0.56, z: 0.2 }, [0, -1, 0.3]) },
    ],
    adereco: [{ tipo: 'barra' }],
    vista: 35,
  })
  criar('press-ombros-halteres', {
    nome: 'Press de ombros com halteres',
    chaves: [
      { ...base, braco: braco({ x: 0.02, y: 0.04, z: 0.3 }, [0, -1, 0.9]) },
      { ...base, braco: braco({ x: 0.02, y: 0.56, z: 0.14 }, [0, -1, 0.5]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 50,
  })
}

{
  const maos = maoEm(0, 0.03, 0.22, [-1, 0.2, 0.7])
  criar('pike', {
    nome: 'Flexões em pico',
    chaves: [
      { pelve: [-0.47, 0.8], tronco: 109, pescoco: 15, perna: pe(-0.95, TY, 0.1, CIMA), braco: maos },
      { pelve: [-0.42, 0.78], tronco: 125, pescoco: 20, perna: pe(-0.95, TY, 0.1, CIMA), braco: maos },
    ],
    vista: 25,
    centroX: -0.45,
  })
}

{
  const base = { pelve: [-0.4, 0.77] as const, tronco: 55, perna: pe(0, TY, 0.14, FRENTE) }
  criar('elevacao-posterior', {
    nome: 'Elevações posteriores',
    chaves: [
      { ...base, braco: braco({ x: 0.0, y: -0.55, z: 0.06 }, [0, -1, 0.4]) },
      { ...base, braco: braco({ x: -0.02, y: -0.1, z: 0.55 }, [0, -0.5, 1]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 60,
    centroX: -0.1,
  })
}

criar('elevacoes-laterais', {
  nome: 'Elevações laterais',
  chaves: [
    { ...emPe, tronco: 3, perna: pe(0, TY, 0.12), braco: braco({ x: 0, y: -0.55, z: 0.06 }, [0, -1, 0.5]) },
    { ...emPe, tronco: 3, perna: pe(0, TY, 0.12), braco: braco({ x: 0.04, y: -0.08, z: 0.56 }, [0, -0.6, 1]) },
  ],
  adereco: [{ tipo: 'halteres' }],
  vista: 65,
})

{
  const base = { pelve: [0, EM_PE_Y] as const, tronco: -4, perna: pe(0, TY, 0.12) }
  criar('face-pull', {
    nome: 'Face pull',
    chaves: [
      { ...base, braco: braco({ x: 0.55, y: 0.1, z: 0.08 }, [0, -1, 0.3]) },
      { ...base, braco: braco({ x: 0.12, y: 0.1, z: 0.26 }, [-0.2, 0.2, 1]) },
    ],
    adereco: [{ tipo: 'cabo', x: 1.25, y: 1.55 }],
    vista: 45,
    centroX: 0.2,
  })
}

/* ═══════════════════ Braços ═══════════════════ */

function rosca(nome: string, adereco: readonly Adereco[], alternada: boolean): Omit<Animacao, 'id'> {
  const base = { ...emPe, perna: pe(0, TY, 0.12) }
  const baixo = braco({ x: 0.04, y: -0.55, z: 0.04 }, [-0.3, -1, 0.1])
  const cima = braco(polar(150, 0, 0.28), [-0.3, -1, 0.1])
  const chaves: Pose[] = alternada
    ? [
        { ...base, braco: baixo },
        { ...base, braco: baixo, bracoD: cima },
        { ...base, braco: baixo },
        { ...base, braco: baixo, bracoE: cima },
      ]
    : [
        { ...base, braco: baixo },
        { ...base, braco: cima },
      ]
  return { nome, chaves, adereco, vista: 45 }
}
criar('rosca', rosca('Rosca', [{ tipo: 'halteres' }], false))
criar('rosca-alternada', rosca('Rosca alternada', [{ tipo: 'halteres' }], true))
criar('rosca-barra', rosca('Rosca com barra', [{ tipo: 'barra' }], false))
criar('rosca-polia', rosca('Rosca na polia', [{ tipo: 'cabo', x: 0.3, y: 0.08 }], false))

{
  const base = { ...emPe, tronco: 8, perna: pe(0, TY, 0.12) }
  criar('extensao-triceps', {
    nome: 'Extensões de tríceps na polia',
    chaves: [
      { ...base, braco: braco({ x: 0.26, y: -0.18, z: 0.06 }, [-1, -0.4, 0.2]) },
      { ...base, braco: braco({ x: 0.05, y: -0.56, z: 0.06 }, [-1, -0.4, 0.2]) },
    ],
    adereco: [{ tipo: 'barra', placas: false }, { tipo: 'cabo', x: 0.1, y: 2.1 }],
    vista: 40,
  })
}

{
  const base = { ...emPe, perna: pe(0, TY, 0.12) }
  criar('triceps-frances', {
    nome: 'Tríceps francês',
    chaves: [
      { ...base, braco: braco({ x: 0.02, y: 0.56, z: 0.07 }, [0, 1, 0.1]) },
      { ...base, braco: braco({ x: -0.12, y: 0.14, z: 0.07 }, [0.2, 1, 0.1]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 40,
  })
}

{
  const maos = maoEm(-0.12, 0.47, 0.22, [-1, 0, 0.3])
  criar('fundos-banco', {
    nome: 'Fundos de tríceps numa cadeira',
    chaves: [
      { pelve: [0.15, 0.55], tronco: -29, perna: pe(0.75, TY, 0.12, CIMA), braco: maos },
      { pelve: [0.1, 0.25], tronco: -28, perna: pe(0.75, TY, 0.12, CIMA), braco: maos },
    ],
    adereco: [banco([-0.42, 0.42], [-0.06, 0.42], 0.5)],
    vista: 35,
    centroX: 0.15,
  })
}

/* ═══════════════════ Pernas ═══════════════════ */

function agachamento(
  nome: string,
  peso: 'barra' | 'frontal' | 'goblet' | 'livre',
  afastamento = 0.17,
): Omit<Animacao, 'id'> {
  const mao =
    peso === 'barra'
      ? braco({ x: -0.1, y: 0.05, z: 0.22 }, [-0.5, -1, 0.3])
      : peso === 'frontal'
        ? braco({ x: 0.17, y: 0.0, z: 0.1 }, [0.4, -1, 0.3])
        : peso === 'goblet'
        ? braco({ x: 0.2, y: 0.02, z: 0.04 }, [0, -1, 0.1])
        : braco({ x: 0.5, y: 0.05, z: 0.06 }, [0, -1, 0.1])
  const lean = peso === 'barra' ? 40 : peso === 'frontal' ? 22 : 28
  return {
    nome,
    chaves: [
      { pelve: [0, EM_PE_Y], tronco: peso === 'barra' ? 4 : 0, perna: pe(0, TY, afastamento), braco: mao },
      { pelve: [-0.27, 0.52], tronco: lean, perna: pe(0, TY, afastamento), braco: mao },
    ],
    adereco: peso === 'barra' || peso === 'frontal' ? [{ tipo: 'barra' }] : peso === 'goblet' ? [{ tipo: 'halteres' }] : [],
    vista: 30,
    segundos: 1.6,
  }
}
criar('agachamento-barra', agachamento('Agachamento com barra', 'barra'))
criar('agachamento-goblet', agachamento('Agachamento goblet', 'goblet'))
criar('agachamento-livre', agachamento('Agachamento livre', 'livre'))
criar('agachamento-frontal', agachamento('Agachamento frontal', 'frontal'))
criar('agachamento-sumo', agachamento('Agachamento sumo', 'goblet', 0.3))

{
  const P = [0, 0.46] as const
  const base = { pelve: P, tronco: -55, braco: braco({ x: 0.15, y: -0.32, z: 0.1 }, [0, -1, 0.5]) }
  criar('leg-press', {
    nome: 'Leg press',
    chaves: [
      { ...base, perna: pe(0.5, 0.88, 0.17, [0.3, 1, 0]) },
      { ...base, perna: pe(0.8, 0.6, 0.17, [0.3, 1, 0]) },
    ],
    adereco: [...encosto(P, -55), { tipo: 'plataforma' }],
    vista: 40,
    centroX: 0.1,
  })
}

{
  const base = { tronco: 0, braco: braco({ x: 0, y: -0.55, z: 0.06 }) }
  const front = pe(0.42, TY, 0.12)
  const rear = pe(-0.42, TY, 0.12, [0.5, -1, 0])
  criar('afundo', {
    nome: 'Afundo',
    chaves: [
      { ...base, pelve: [0, 0.8], pernaE: front, pernaD: rear },
      { ...base, pelve: [0, 0.5], pernaE: front, pernaD: rear },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 40,
  })
  criar('afundo-livre', {
    nome: 'Afundo sem peso',
    chaves: [
      { ...base, pelve: [0, 0.8], pernaE: front, pernaD: rear, braco: braco({ x: 0.1, y: -0.2, z: 0.2 }) },
      { ...base, pelve: [0, 0.5], pernaE: front, pernaD: rear, braco: braco({ x: 0.1, y: -0.2, z: 0.2 }) },
    ],
    vista: 40,
  })
}

{
  const base = { tronco: 0, braco: braco({ x: 0, y: -0.55, z: 0.06 }) }
  const frente = pe(0.45, TY, 0.12)
  const tras = pe(-0.65, 0.5, 0.12, [0, -1, 0])
  criar('bulgaro', {
    nome: 'Agachamento búlgaro',
    chaves: [
      { ...base, pelve: [0, 0.8], pernaE: frente, pernaD: tras },
      { ...base, pelve: [0, 0.5], pernaE: frente, pernaD: tras },
    ],
    adereco: [banco([-0.85, 0.43], [-0.5, 0.43], 0.3), { tipo: 'halteres' }],
    vista: 40,
    centroX: -0.1,
  })
}

{
  const base = { braco: braco({ x: 0, y: -0.55, z: 0.06 }) }
  criar('subida-degrau', {
    nome: 'Subida ao degrau',
    chaves: [
      {
        ...base,
        pelve: [0.05, 0.86],
        tronco: 4,
        pernaE: pe(0.38, 0.47, 0.12, FRENTE),
        pernaD: pe(-0.12, TY, 0.12, FRENTE),
      },
      {
        ...base,
        pelve: [0.38, 1.29],
        tronco: 0,
        pernaE: pe(0.38, 0.47, 0.12, FRENTE),
        pernaD: pe(0.62, 0.95, 0.12, FRENTE),
      },
    ],
    adereco: [banco([0.12, 0.4], [0.62, 0.4], 0.4), { tipo: 'halteres' }],
    vista: 40,
    centroX: 0.2,
    segundos: 1.6,
  })
}

{
  const base = { pelve: [0, 0.54] as const, tronco: -10, braco: braco({ x: 0.1, y: -0.36, z: 0.06 }) }
  criar('extensao-pernas', {
    nome: 'Extensão de pernas na máquina',
    chaves: [
      { ...base, perna: pe(0.5, 0.14, 0.14, [0.3, 1, 0]) },
      { ...base, perna: pe(0.86, 0.5, 0.14, [0.3, 1, 0]) },
    ],
    adereco: [assento(-0.2, 0.3, 0.44), costas(-0.2, 0.44, 1.2)],
    vista: 40,
    centroX: 0.2,
  })
}

{
  const base = { pelve: [0, 0.54] as const, tronco: 90, braco: braco({ x: 0.3, y: -0.2, z: 0.1 }, [0, -1, 0.3]) }
  criar('flexao-pernas', {
    nome: 'Flexão de pernas deitado',
    chaves: [
      { ...base, perna: pe(-0.86, 0.56, 0.1, [-0.3, -1, 0]) },
      { ...base, perna: pe(-0.24, 0.92, 0.1, [-0.3, -1, 0]) },
    ],
    adereco: [banco([-0.95, 0.42], [0.3, 0.42], 0.34)],
    vista: 40,
    centroX: -0.2,
  })
}

/* ═══════════════════ Anca ═══════════════════ */

{
  const base = { perna: pe(0, TY, 0.14, FRENTE) }
  criar('peso-morto', {
    nome: 'Peso morto',
    chaves: [
      { ...base, pelve: [-0.35, 0.5], tronco: 48, braco: braco({ x: 0.03, y: -0.56, z: 0.18 }, [0, -1, 0.3]) },
      { ...base, pelve: [0, EM_PE_Y], tronco: 0, braco: braco({ x: 0.03, y: -0.56, z: 0.18 }, [0, -1, 0.3]) },
    ],
    adereco: [{ tipo: 'barra' }],
    vista: 30,
    segundos: 1.6,
  })
  const romeno = (nome: string, adereco: readonly Adereco[]): Omit<Animacao, 'id'> => ({
    nome,
    chaves: [
      { ...base, pelve: [0, EM_PE_Y], tronco: 0, braco: braco({ x: 0.03, y: -0.56, z: 0.16 }, [0, -1, 0.3]) },
      { ...base, pelve: [-0.48, 0.8], tronco: 75, braco: braco({ x: 0.03, y: -0.56, z: 0.16 }, [0, -1, 0.3]) },
    ],
    adereco,
    vista: 30,
    segundos: 1.6,
    centroX: -0.1,
  })
  criar('romeno-barra', romeno('Peso morto romeno', [{ tipo: 'barra' }]))
  criar('romeno-halteres', romeno('Stiff com halteres', [{ tipo: 'halteres' }]))
}

{
  const base = { perna: pe(0.42, TY, 0.14, [0.3, 1, 0]) }
  criar('hip-thrust', {
    nome: 'Hip thrust',
    chaves: [
      { ...base, pelve: [-0.1, 0.25], tronco: -53, braco: maoEm(-0.1, 0.38, 0.26, [0, -1, 0.3]) },
      { ...base, pelve: [-0.02, 0.6], tronco: -96, braco: maoEm(-0.02, 0.72, 0.26, [0, -1, 0.3]) },
    ],
    adereco: [banco([-0.95, 0.42], [-0.45, 0.42], 0.4), { tipo: 'barra' }],
    vista: 35,
    centroX: -0.1,
  })
}

{
  const feet = pe(0.55, TY, 0.14, CIMA)
  const maosNoChao = braco({ x: 0.5, y: -0.0, z: 0.1 }, CIMA)
  criar('ponte', {
    nome: 'Ponte de glúteos',
    chaves: [
      { pelve: [0, 0.1], tronco: -90, perna: feet, braco: maosNoChao },
      { pelve: [-0.1, 0.42], tronco: -125, perna: feet, braco: maosNoChao },
    ],
    vista: 35,
    centroX: -0.05,
  })
  criar('ponte-halter', {
    nome: 'Ponte de glúteos com halter',
    chaves: [
      { pelve: [0, 0.1], tronco: -90, perna: feet, braco: maoEm(0, 0.24, 0.08, [0, 1, 0.3]) },
      { pelve: [-0.1, 0.42], tronco: -125, perna: feet, braco: maoEm(-0.1, 0.56, 0.08, [0, 1, 0.3]) },
    ],
    adereco: [{ tipo: 'halteres' }],
    vista: 35,
    centroX: -0.05,
  })
  const levantada = pe(0.78, 0.55, 0.14, CIMA)
  criar('ponte-unilateral', {
    nome: 'Ponte de glúteos a uma perna',
    chaves: [
      { pelve: [0, 0.1], tronco: -90, pernaE: feet, pernaD: pe(0.8, 0.3, 0.14, CIMA), braco: maosNoChao },
      { pelve: [-0.1, 0.42], tronco: -125, pernaE: feet, pernaD: levantada, braco: maosNoChao },
    ],
    vista: 35,
    centroX: -0.05,
  })
}

{
  const tronco = { tronco: 2 }
  criar('gemeos', {
    nome: 'Elevação de gémeos',
    chaves: [
      { ...tronco, pelve: [0, EM_PE_Y], pe: 0, perna: pe(0, TY, 0.12), braco: braco({ x: 0, y: -0.55, z: 0.1 }) },
      { ...tronco, pelve: [0, EM_PE_Y + 0.09], pe: -40, perna: pe(0, TY + 0.09, 0.12), braco: braco({ x: 0, y: -0.55, z: 0.1 }) },
    ],
    vista: 40,
    segundos: 1.2,
  })
}

/* ═══════════════════ Core ═══════════════════ */

{
  const tornozelo = [-1.25, TY] as const
  const a = linhaDoCorpo(tornozelo, 0.34)
  const b = linhaDoCorpo(tornozelo, 0.36)
  const antebraco = maoEm(a.ombroX + 0.25, 0.04, 0.12, [-0.5, -1, 0.2])
  criar('prancha', {
    nome: 'Prancha',
    chaves: [
      { pelve: a.pelve, tronco: a.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: antebraco },
      { pelve: b.pelve, tronco: b.tronco, perna: pe(tornozelo[0], tornozelo[1], 0.1, CIMA), braco: antebraco },
    ],
    vista: 30,
    centroX: -0.55,
    segundos: 2,
  })
}

{
  const tornozelo = [-1.25, TY] as const
  const c = linhaDoCorpo(tornozelo, 0.52)
  const pernaDeBaixo = perna(-0.86, -0.07, CIMA)
  const pernaDeCima = perna(-0.86, -0.17, CIMA)
  criar('prancha-lateral', {
    nome: 'Prancha lateral',
    chaves: [
      {
        pelve: c.pelve,
        tronco: c.tronco,
        rolagem: 90,
        pernaD: pernaDeBaixo,
        pernaE: pernaDeCima,
        bracoD: maoEm(c.ombroX + 0.25, 0.04, 0, [-0.5, -1, 0]),
        bracoE: braco({ x: 0, y: 0.56, z: 0 }, [0, 0, 1]),
      },
      {
        pelve: [c.pelve[0], c.pelve[1] + 0.02],
        tronco: c.tronco - 1,
        rolagem: 90,
        pernaD: pernaDeBaixo,
        pernaE: pernaDeCima,
        bracoD: maoEm(c.ombroX + 0.25, 0.04, 0, [-0.5, -1, 0]),
        bracoE: braco({ x: 0, y: 0.56, z: 0 }, [0, 0, 1]),
      },
    ],
    vista: 40,
    centroX: -0.5,
    segundos: 2,
  })
}

{
  const deitado = { tronco: -90, pelve: [0, 0.1] as const }
  const bracosCima = braco({ x: 0, y: 0.56, z: 0.08 }, CIMA)
  const mesa = pe(0.43, 0.56, 0.12, CIMA)
  const neutro: Pose = { ...deitado, perna: mesa, braco: bracosCima }
  criar('dead-bug', {
    nome: 'Dead bug',
    chaves: [
      neutro,
      { ...neutro, pernaE: pe(0.86, 0.22, 0.12, CIMA), bracoD: braco({ x: -0.55, y: 0.05, z: 0.1 }, CIMA) },
      neutro,
      { ...neutro, pernaD: pe(0.86, 0.22, 0.12, CIMA), bracoE: braco({ x: -0.55, y: 0.05, z: 0.1 }, CIMA) },
    ],
    vista: 40,
    centroX: -0.05,
    segundos: 1.1,
  })
}

{
  const base = { tronco: -90, pelve: [0, 0.1] as const, braco: braco({ x: 0.55, y: 0, z: 0.1 }, CIMA) }
  criar('elevacao-pernas', {
    nome: 'Elevação de pernas',
    chaves: [
      { ...base, perna: pe(0.86, 0.2, 0.1, CIMA) },
      { ...base, perna: pe(0.04, 0.97, 0.1, CIMA) },
    ],
    vista: 40,
    centroX: -0.05,
  })
}

{
  const base = { pelve: [0, 0.1] as const, perna: pe(0.52, TY, 0.14, CIMA), braco: braco({ x: 0.15, y: -0.05, z: 0.14 }, [0, 0.3, 1]) }
  criar('crunch', {
    nome: 'Abdominais',
    chaves: [
      { ...base, tronco: -90 },
      { ...base, tronco: -62, pescoco: 14 },
    ],
    vista: 40,
    centroX: -0.05,
  })
}

{
  const maoBase = braco({ x: -0.02, y: -0.55, z: 0.04 }, [0, -1, 0.2])
  const base = { pelve: [-0.5, 0.5] as const, tronco: 79, perna: pe(-0.93, 0.08, 0.1, [0.5, -1, 0]), braco: maoBase }
  const bracoLonge = braco({ x: 0.57, y: 0.06, z: 0.04 }, [0, -1, 0.2])
  const pernaLonge = pe(-1.35, 0.55, 0.1, [0.5, -1, 0])
  criar('bird-dog', {
    nome: 'Bird dog',
    chaves: [
      base,
      { ...base, bracoD: bracoLonge, pernaE: pernaLonge },
      base,
      { ...base, bracoE: bracoLonge, pernaD: pernaLonge },
    ],
    vista: 35,
    centroX: -0.55,
    segundos: 1.3,
  })
}

{
  const base = { pelve: [0, 0.52] as const, perna: pe(-0.44, 0.08, 0.1, [0.4, -1, 0]), braco: braco({ x: 0.1, y: 0.18, z: 0.1 }, [-0.3, -0.5, 1]) }
  criar('abdominal-polia', {
    nome: 'Abdominais na polia',
    chaves: [
      { ...base, tronco: 6 },
      { ...base, tronco: 62, pescoco: 15 },
    ],
    adereco: [{ tipo: 'cabo', x: 0.05, y: 2.1 }],
    vista: 30,
  })
}

/* ═══════════════════ Mais exercícios de ginásio ═══════════════════ */

{
  const base = { tronco: -90, pelve: [0, 0.52] as const, perna: pe(0.45, TY, 0.14, CIMA) }
  const bancoFlat = banco([-0.66, 0.4], [0.3, 0.4])
  criar('crucifixo-banco', {
    nome: 'Crucifixo com halteres',
    chaves: [
      { ...base, braco: braco({ x: 0, y: 0.56, z: 0.04 }, CIMA) },
      { ...base, braco: braco({ x: 0, y: -0.06, z: 0.55 }, [0, 0.3, 1]) },
    ],
    adereco: [bancoFlat, { tipo: 'halteres' }],
    vista: 65,
    centroX: -0.1,
  })
  criar('pullover-halter', {
    nome: 'Pullover com haltere',
    chaves: [
      { ...base, braco: braco({ x: 0, y: 0.56, z: 0.07 }, CIMA) },
      { ...base, braco: braco({ x: -0.5, y: 0.1, z: 0.07 }, CIMA) },
    ],
    adereco: [bancoFlat, { tipo: 'halteres' }],
    vista: 40,
    centroX: -0.15,
  })
  criar('skullcrusher', {
    nome: 'Extensão de tríceps deitado',
    chaves: [
      { ...base, braco: braco({ x: 0, y: 0.56, z: 0.1 }, CIMA) },
      { ...base, braco: braco({ x: -0.22, y: 0.2, z: 0.1 }, [0, 1, 0.1]) },
    ],
    adereco: [bancoFlat, { tipo: 'barra', placas: false }],
    vista: 35,
    centroX: -0.15,
  })
}

{
  const maos = maoEm(0, 1.0, 0.25, [-1, 0, 0.4])
  const pernas = perna(-0.3, -0.62, [1, -0.3, 0])
  criar('fundos-paralelas', {
    nome: 'Fundos nas paralelas',
    chaves: [
      { pelve: [-0.13, 1.1], tronco: 15, perna: pernas, braco: maos },
      { pelve: [-0.1, 0.72], tronco: 20, perna: pernas, braco: maos },
    ],
    adereco: [{ tipo: 'paralelas', x: 0, y: 1.0 }],
    vista: 40,
    segundos: 1.6,
  })
}

{
  const base = {
    pelve: [0, 0.85] as const,
    perna: pe(-0.62, 0.22, 0.1, [1, 0.2, 0]),
    braco: braco({ x: 0.12, y: -0.12, z: 0.14 }, [0.3, -1, 0.5]),
  }
  criar('hiperextensao', {
    nome: 'Hiperextensões',
    chaves: [
      { ...base, tronco: 130, pescoco: 10 },
      { ...base, tronco: 88 },
    ],
    adereco: [banco([-0.2, 0.76], [0.18, 0.76], 0.34)],
    vista: 35,
    centroX: 0.1,
  })
}

criar('elevacao-frontal', {
  nome: 'Elevações frontais',
  chaves: [
    { ...emPe, tronco: 2, perna: pe(0, TY, 0.12), braco: braco({ x: 0.04, y: -0.55, z: 0.06 }, [0, -1, 0.3]) },
    { ...emPe, tronco: 2, perna: pe(0, TY, 0.12), braco: braco({ x: 0.55, y: 0.05, z: 0.06 }, [0, -1, 0.3]) },
  ],
  adereco: [{ tipo: 'halteres' }],
  vista: 40,
})

criar('remada-alta', {
  nome: 'Remada alta',
  chaves: [
    { ...emPe, perna: pe(0, TY, 0.12), braco: braco({ x: 0.08, y: -0.5, z: 0.14 }, [0, -1, 0.5]) },
    { ...emPe, perna: pe(0, TY, 0.12), braco: braco({ x: 0.1, y: -0.14, z: 0.12 }, [0, 0.6, 1]) },
  ],
  adereco: [{ tipo: 'barra' }],
  vista: 35,
})

{
  const base = { pelve: [0, 0.5] as const, tronco: 4, perna: pe(0.4, TY, 0.14, FRENTE) }
  criar('rosca-scott', {
    nome: 'Rosca scott',
    chaves: [
      { ...base, braco: braco({ x: 0.42, y: -0.42, z: 0.1 }, [0.7, -1, 0.1]) },
      { ...base, braco: braco({ x: 0.1, y: 0.02, z: 0.1 }, [0.7, -1, 0.1]) },
    ],
    adereco: [assento(-0.22, 0.26, 0.45), banco([0, 0.82], [0.42, 0.46], 0.34, false), { tipo: 'barra', placas: false }],
    vista: 40,
    centroX: 0.1,
  })
}

{
  const base = {
    pelve: [0, 0.5] as const,
    tronco: 40,
    pernaE: pe(0.42, TY, 0.3),
    pernaD: pe(0.42, TY, 0.3),
    bracoE: braco({ x: 0.12, y: -0.4, z: 0 }, [0, -1, 0.2]),
  }
  criar('rosca-concentrada', {
    nome: 'Rosca concentrada',
    chaves: [
      { ...base, bracoD: braco({ x: 0.02, y: -0.55, z: 0.02 }, [0.3, -1, 0]) },
      { ...base, bracoD: braco({ x: 0.12, y: -0.05, z: 0.02 }, [0.3, -1, 0]) },
    ],
    adereco: [assento(-0.22, 0.26, 0.45), { tipo: 'halteres', lado: 'd' }],
    vista: 55,
    centroX: 0.1,
  })
}

{
  const base = {
    pelve: [-0.42, 0.78] as const,
    tronco: 60,
    perna: pe(0, TY, 0.14, FRENTE),
    bracoE: braco({ x: 0.08, y: -0.56, z: 0.04 }),
  }
  criar('kickback-triceps', {
    nome: 'Kickback de tríceps',
    chaves: [
      { ...base, bracoD: braco({ x: -0.3, y: -0.27, z: 0.04 }, [-1, 0.3, 0]) },
      { ...base, bracoD: braco({ x: -0.57, y: 0, z: 0.04 }, [-1, 0.3, 0]) },
    ],
    adereco: [banco([0, 0.42], [0.5, 0.42], 0.3), { tipo: 'halteres', lado: 'd' }],
    vista: 50,
    centroX: -0.1,
  })
}

{
  const base = { pelve: [0, 0.55] as const, tronco: -8, braco: braco({ x: 0.1, y: -0.36, z: 0.06 }) }
  criar('flexao-pernas-sentado', {
    nome: 'Flexão de pernas sentado',
    chaves: [
      { ...base, perna: pe(0.85, 0.5, 0.14, [0.5, 1, 0]) },
      { ...base, perna: pe(0.22, 0.12, 0.14, [0.5, 1, 0]) },
    ],
    adereco: [assento(-0.2, 0.3, 0.44), costas(-0.2, 0.44, 1.2)],
    vista: 40,
    centroX: 0.2,
  })
}

{
  const base = { pelve: [0, 0.55] as const, tronco: 0, braco: braco({ x: 0.3, y: -0.42, z: 0.14 }, [0, -1, 0.3]) }
  criar('gemeos-sentado', {
    nome: 'Gémeos sentado',
    chaves: [
      { ...base, pe: 0, perna: pe(0.45, TY, 0.14, [0.3, 1, 0]) },
      { ...base, pe: -40, perna: pe(0.45, TY + 0.09, 0.14, [0.3, 1, 0]) },
    ],
    adereco: [assento(-0.22, 0.26, 0.44)],
    vista: 40,
    segundos: 1.2,
    centroX: 0.1,
  })
}

{
  const base = { pelve: [0, 0.55] as const, tronco: -8, braco: braco({ x: 0.12, y: -0.32, z: 0.2 }, [0, -1, 0.3]) }
  criar('abducao-ancas', {
    nome: 'Abdução de ancas na máquina',
    chaves: [
      { ...base, perna: pe(0.38, 0.1, 0.12, [0.4, 1, 0.3]) },
      { ...base, perna: pe(0.38, 0.1, 0.5, [0.4, 1, 0.9]) },
    ],
    adereco: [assento(-0.2, 0.3, 0.44), costas(-0.2, 0.44, 1.2)],
    vista: 70,
    centroX: 0.1,
  })
}

{
  const joelhos = pe(-0.45, 0.11, 0.1, [0.2, -1, 0])
  criar('rolo-abdominal', {
    nome: 'Rolo abdominal',
    chaves: [
      { pelve: [-0.1, 0.46], tronco: 62, perna: joelhos, braco: maoEm(0.3, 0.1, 0.15, [0, -1, 0.3]) },
      { pelve: [-0.05, 0.46], tronco: 84, perna: joelhos, braco: maoEm(0.85, 0.1, 0.15, [0, -1, 0.3]) },
    ],
    vista: 35,
    centroX: 0.15,
    segundos: 1.7,
  })
}

{
  const maos = maoEm(0.1, 2.02, 0.28, [0, -1, 0.9])
  criar('elevacao-joelhos', {
    nome: 'Elevação de joelhos suspenso',
    chaves: [
      { pelve: [0, 1.0], tronco: 0, perna: perna(-0.12, -0.8, FRENTE), braco: maos },
      { pelve: [0, 1.0], tronco: -8, perna: perna(0.3, -0.5, [1, 0.2, 0]), braco: maos },
    ],
    adereco: [{ tipo: 'barraFixa', x: 0.1, y: 2.02 }],
    vista: 40,
  })
}

/** Todas as animações, por identificador. */
export const ANIMACOES: Readonly<Record<string, Animacao>> = Object.fromEntries(
  Object.entries(ANIMACOES_POR_ID).map(([id, a]) => [id, { id, ...a }]),
)

// Ajuda a saber quais as animações existentes (o mapa dos exercícios verifica contra esta lista).
export const IDS_DAS_ANIMACOES: readonly string[] = Object.keys(ANIMACOES)

