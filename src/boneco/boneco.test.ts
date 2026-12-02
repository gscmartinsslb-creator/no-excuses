import { describe, expect, it } from 'vitest'
import { BIBLIOTECA } from '../plano/biblioteca'
import { ANIMACOES, IDS_DAS_ANIMACOES } from './animacoes'
import { desenhar } from './desenho'
import { construir, MEDIDAS, resolverPose, type Juntas } from './esqueleto'
import { doisOssos, norma, sub, v3 } from './geometria'
import { poseNoInstante, suavizar } from './interpolar'
import { animacaoDoExercicio, ANIMACAO_DO_EXERCICIO } from './mapa'

const todasAsArticulacoes = (j: Juntas) =>
  [j.pelve, j.pescoco, j.topoPescoco, j.cabeca].concat(
    ...(['e', 'd'] as const).map((l) => [
      j.ombro[l],
      j.cotovelo[l],
      j.mao[l],
      j.anca[l],
      j.joelho[l],
      j.tornozelo[l],
      j.calcanhar[l],
      j.biqueira[l],
    ]),
  )

/** Instantes por que passa cada animação, incluindo o meio de cada passagem. */
function instantes(id: string): number[] {
  const a = ANIMACOES[id]!
  const passo = a.segundos ?? 1.4
  const total = a.chaves.length * passo
  return Array.from({ length: Math.round(total / 0.05) }, (_, i) => i * 0.05)
}

describe('cinemática de dois ossos', () => {
  it('mantém sempre o comprimento dos ossos', () => {
    const { junta, ponta } = doisOssos(v3(0, 1, 0), v3(0.3, 0.5, 0.1), 0.45, 0.43, v3(1, 0, 0))
    expect(norma(sub(junta, v3(0, 1, 0)))).toBeCloseTo(0.45, 6)
    expect(norma(sub(ponta, junta))).toBeCloseTo(0.43, 6)
  })

  it('não estica o osso quando o alvo está longe: fica no máximo alcance', () => {
    const { junta, ponta } = doisOssos(v3(0, 1, 0), v3(0, -5, 0), 0.45, 0.43, v3(1, 0, 0))
    expect(norma(sub(ponta, v3(0, 1, 0)))).toBeLessThan(0.88)
    expect(norma(sub(junta, v3(0, 1, 0)))).toBeCloseTo(0.45, 6)
  })

  it('dobra para o lado do polo', () => {
    const frente = doisOssos(v3(0, 1, 0), v3(0, 0.3, 0), 0.45, 0.43, v3(1, 0, 0))
    const tras = doisOssos(v3(0, 1, 0), v3(0, 0.3, 0), 0.45, 0.43, v3(-1, 0, 0))
    expect(frente.junta.x).toBeGreaterThan(0.1)
    expect(tras.junta.x).toBeLessThan(-0.1)
  })

  it('não rebenta quando o polo é paralelo ao alvo', () => {
    const { junta } = doisOssos(v3(0, 1, 0), v3(0, 0.3, 0), 0.45, 0.43, v3(0, -1, 0))
    expect(Number.isFinite(junta.x + junta.y + junta.z)).toBe(true)
  })
})

describe('mapa dos exercícios', () => {
  it('todos os exercícios da biblioteca têm boneco', () => {
    const sem = BIBLIOTECA.filter((e) => !animacaoDoExercicio(e.key)).map((e) => e.key)
    expect(sem).toEqual([])
  })

  it('o mapa só aponta para animações que existem e para exercícios da biblioteca', () => {
    const chaves = new Set(BIBLIOTECA.map((e) => e.key))
    for (const [chave, id] of Object.entries(ANIMACAO_DO_EXERCICIO)) {
      expect(chaves.has(chave), `exercício desconhecido: ${chave}`).toBe(true)
      expect(IDS_DAS_ANIMACOES, `animação desconhecida: ${id}`).toContain(id)
    }
  })

  it('não há animações a mais que ninguém usa', () => {
    const usadas = new Set(Object.values(ANIMACAO_DO_EXERCICIO))
    expect(IDS_DAS_ANIMACOES.filter((id) => !usadas.has(id))).toEqual([])
  })

  it('exercícios criados pela pessoa ou desconhecidos não têm boneco', () => {
    expect(animacaoDoExercicio('u:abc')).toBeNull()
    expect(animacaoDoExercicio('nao-existe')).toBeNull()
  })
})

describe.each(IDS_DAS_ANIMACOES)('animação %s', (id) => {
  const animacao = ANIMACOES[id]!

  it('tem pelo menos duas poses e um nome', () => {
    expect(animacao.chaves.length).toBeGreaterThanOrEqual(2)
    expect(animacao.nome.length).toBeGreaterThan(2)
    expect(animacao.id).toBe(id)
  })

  it('os ossos têm sempre o mesmo tamanho e tudo fica finito', () => {
    for (const t of instantes(id)) {
      const j = construir(poseNoInstante(animacao, t))
      for (const p of todasAsArticulacoes(j)) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true)
      for (const l of ['e', 'd'] as const) {
        expect(norma(sub(j.cotovelo[l], j.ombro[l]))).toBeCloseTo(MEDIDAS.braco, 5)
        expect(norma(sub(j.mao[l], j.cotovelo[l]))).toBeCloseTo(MEDIDAS.antebraco, 5)
        expect(norma(sub(j.joelho[l], j.anca[l]))).toBeCloseTo(MEDIDAS.coxa, 5)
        expect(norma(sub(j.tornozelo[l], j.joelho[l]))).toBeCloseTo(MEDIDAS.canela, 5)
      }
    }
  })

  it('o corpo nunca atravessa o chão', () => {
    for (const t of instantes(id)) {
      const j = construir(poseNoInstante(animacao, t))
      for (const p of todasAsArticulacoes(j)) expect(p.y, `t=${t}`).toBeGreaterThan(-0.03)
    }
  })

  it('repete-se em ciclo e começa na primeira pose', () => {
    const ciclo = animacao.chaves.length * (animacao.segundos ?? 1.4)
    const a = construir(poseNoInstante(animacao, 0))
    const b = construir(poseNoInstante(animacao, ciclo))
    const primeira = construir(resolverPose(animacao.chaves[0]!))
    expect(norma(sub(a.mao.d, b.mao.d))).toBeLessThan(1e-9)
    expect(norma(sub(a.mao.d, primeira.mao.d))).toBeLessThan(1e-9)
    expect(norma(sub(a.pelve, primeira.pelve))).toBeLessThan(1e-9)
  })

  it('o movimento é contínuo (sem saltos de uma imagem para a seguinte)', () => {
    const passo = 1 / 30
    const ts = instantes(id)
    for (const t of ts) {
      const antes = construir(poseNoInstante(animacao, t))
      const depois = construir(poseNoInstante(animacao, t + passo))
      for (const l of ['e', 'd'] as const) {
        expect(norma(sub(antes.mao[l], depois.mao[l])), `mão ${l} em t=${t}`).toBeLessThan(0.09)
        expect(norma(sub(antes.joelho[l], depois.joelho[l])), `joelho ${l} em t=${t}`).toBeLessThan(0.09)
      }
      expect(norma(sub(antes.pelve, depois.pelve))).toBeLessThan(0.09)
    }
  })

  it('desenha de qualquer ângulo, com o chão por trás de tudo', () => {
    const j = construir(poseNoInstante(animacao, 0.7))
    for (const yaw of [0, 35, 90, 180, -60]) {
      const formas = desenhar(j, animacao.adereco ?? [], { yaw }, animacao.centroX ?? 0)
      expect(formas.length).toBeGreaterThan(10)
      expect(formas[0]?.tipo).toBe('poligono')
      for (let i = 1; i < formas.length; i++) expect(formas[i]!.prof).toBeGreaterThanOrEqual(formas[i - 1]!.prof)
    }
  })
})

describe('suavização', () => {
  it('pára um instante em cada ponta e vai de 0 a 1', () => {
    expect(suavizar(0)).toBe(0)
    expect(suavizar(0.05)).toBe(0)
    expect(suavizar(0.5)).toBeCloseTo(0.5, 6)
    expect(suavizar(0.95)).toBe(1)
    expect(suavizar(1)).toBe(1)
  })
})
