import { describe, expect, it } from 'vitest'
import { ALIMENTOS, procurarAlimentos, valoresPara } from './alimentos'
import { calcularMetas } from './metas'
import { daRefeicao, somar } from './totais'
import type { AlimentoRegistado, BaseDasMetas } from './tipos'

const homem: BaseDasMetas['corpo'] = { idade: 30, alturaCm: 180, pesoKg: 80, sexo: 'masculino' }
const mulher: BaseDasMetas['corpo'] = { idade: 25, alturaCm: 165, pesoKg: 60, sexo: 'feminino' }

describe('calcularMetas (Mifflin-St Jeor)', () => {
  it('sem dados do corpo não inventa: devolve null', () => {
    expect(calcularMetas({ objetivo: 'musculo', corpo: null }, 3)).toBeNull()
  })

  it('homem, ganhar músculo, 3 treinos: metabolismo 1780, manutenção ~2603, +10%', () => {
    expect(calcularMetas({ objetivo: 'musculo', corpo: homem }, 3)).toEqual({ calorias: 2850, proteinaG: 145 })
  })

  it('mulher, perder gordura, 2 treinos: -20% e mais proteína por quilo', () => {
    expect(calcularMetas({ objetivo: 'perder-gordura', corpo: mulher }, 2)).toEqual({ calorias: 1500, proteinaG: 120 })
  })

  it('o objetivo muda as calorias: perder < saúde < força < músculo', () => {
    const c = (objetivo: NonNullable<BaseDasMetas['objetivo']>) => calcularMetas({ objetivo, corpo: homem }, 3)!.calorias
    expect(c('perder-gordura')).toBeLessThan(c('saude'))
    expect(c('saude')).toBeLessThan(c('forca'))
    expect(c('forca')).toBeLessThan(c('musculo'))
  })

  it('mais dias de treino, mais calorias', () => {
    const c = (dias: number) => calcularMetas({ objetivo: 'saude', corpo: homem }, dias)!.calorias
    expect(c(6)).toBeGreaterThan(c(4))
    expect(c(4)).toBeGreaterThan(c(2))
  })

  it('sem objetivo conhecido usa o de saúde', () => {
    expect(calcularMetas({ objetivo: null, corpo: homem }, 3)).toEqual(calcularMetas({ objetivo: 'saude', corpo: homem }, 3))
  })

  it('nunca sugere menos do que o mínimo de segurança (1500 homens, 1200 mulheres)', () => {
    const pequena = { idade: 50, alturaCm: 150, pesoKg: 45, sexo: 'feminino' as const }
    expect(calcularMetas({ objetivo: 'perder-gordura', corpo: pequena }, 0)?.calorias).toBe(1200)
    const pequeno = { idade: 70, alturaCm: 150, pesoKg: 45, sexo: 'masculino' as const }
    expect(calcularMetas({ objetivo: 'perder-gordura', corpo: pequeno }, 0)?.calorias).toBe(1500)
  })

  it('os valores ficam arredondados (calorias a 50, proteína a 5) e dentro dos limites da base de dados', () => {
    for (const corpo of [homem, mulher]) {
      for (const objetivo of ['musculo', 'perder-gordura', 'forca', 'saude'] as const) {
        for (const dias of [0, 2, 4, 6, 7, 9]) {
          const m = calcularMetas({ objetivo, corpo }, dias)!
          expect(m.calorias % 50).toBe(0)
          expect(m.proteinaG % 5).toBe(0)
          expect(m.calorias).toBeGreaterThanOrEqual(1000)
          expect(m.calorias).toBeLessThanOrEqual(6000)
          expect(m.proteinaG).toBeGreaterThanOrEqual(20)
          expect(m.proteinaG).toBeLessThanOrEqual(400)
        }
      }
    }
  })

  it('dias de treino absurdos não rebentam as contas', () => {
    expect(calcularMetas({ objetivo: 'saude', corpo: homem }, 99)).toEqual(calcularMetas({ objetivo: 'saude', corpo: homem }, 7))
    expect(calcularMetas({ objetivo: 'saude', corpo: homem }, -3)).toEqual(calcularMetas({ objetivo: 'saude', corpo: homem }, 0))
  })
})

describe('tabela de alimentos', () => {
  it('tem identificadores únicos e valores plausíveis por 100 g', () => {
    expect(new Set(ALIMENTOS.map((a) => a.id)).size).toBe(ALIMENTOS.length)
    for (const a of ALIMENTOS) {
      expect(a.nome.trim().length, a.id).toBeGreaterThan(2)
      expect(a.kcal, a.id).toBeGreaterThanOrEqual(0)
      expect(a.kcal, a.id).toBeLessThanOrEqual(900)
      expect(a.prot, a.id).toBeGreaterThanOrEqual(0)
      expect(a.prot, a.id).toBeLessThanOrEqual(100)
      expect(a.porcao, a.id).toBeGreaterThan(0)
      // 1 g de proteína dá ~4 kcal: a proteína nunca pode render mais calorias do que o alimento tem.
      expect(a.prot * 4, a.id).toBeLessThanOrEqual(a.kcal + 5)
    }
  })

  it('procura sem ligar a acentos nem a maiúsculas', () => {
    expect(procurarAlimentos('SALMAO').map((a) => a.id)).toContain('salmao')
    expect(procurarAlimentos('maçã').map((a) => a.id)).toEqual(['maca'])
    expect(procurarAlimentos('maca').map((a) => a.id)).toEqual(['maca'])
  })

  it('todas as palavras têm de aparecer, em qualquer ordem', () => {
    expect(procurarAlimentos('frango peito').map((a) => a.id)).toEqual(['frango-peito'])
    expect(procurarAlimentos('frango bife')).toEqual([])
  })

  it('os que começam pelo que escreveste vêm primeiro', () => {
    const ids = procurarAlimentos('pão').map((a) => a.id)
    expect(ids.slice(0, 2).sort()).toEqual(['pao-integral', 'pao-trigo'])
    const r = procurarAlimentos('de', [
      { id: 'a', nome: 'Pão de trigo', kcal: 1, prot: 1, porcao: 1 },
      { id: 'b', nome: 'Delícia', kcal: 1, prot: 1, porcao: 1 },
    ])
    expect(r.map((x) => x.id)).toEqual(['b', 'a'])
  })

  it('sem texto (ou só espaços) não devolve nada, e respeita o limite', () => {
    expect(procurarAlimentos('')).toEqual([])
    expect(procurarAlimentos('   ')).toEqual([])
    expect(procurarAlimentos('a', ALIMENTOS, 3).length).toBeLessThanOrEqual(3)
  })

  it('caracteres especiais não rebentam a procura', () => {
    expect(procurarAlimentos('(.*')).toEqual([])
    expect(procurarAlimentos('[')).toEqual([])
  })

  it('valoresPara escala por gramas: calorias inteiras, proteína com 1 casa', () => {
    const frango = ALIMENTOS.find((a) => a.id === 'frango-peito')!
    expect(valoresPara(frango, 150)).toEqual({ calorias: 248, proteinaG: 46.5 })
    expect(valoresPara(frango, 100)).toEqual({ calorias: 165, proteinaG: 31 })
    expect(valoresPara(frango, 0)).toEqual({ calorias: 0, proteinaG: 0 })
    expect(valoresPara({ kcal: 89, prot: 1.1 }, 120)).toEqual({ calorias: 107, proteinaG: 1.3 })
  })
})

describe('totais', () => {
  const item = (refeicao: AlimentoRegistado['refeicao'], calorias: number, proteinaG: number): AlimentoRegistado => ({
    id: `${refeicao}-${calorias}`,
    data: '2026-12-01',
    refeicao,
    nome: 'x',
    gramas: null,
    calorias,
    proteinaG,
  })

  it('sem alimentos o total é zero', () => {
    expect(somar([])).toEqual({ calorias: 0, proteinaG: 0 })
  })

  it('soma sem erros de vírgula flutuante', () => {
    expect(somar([item('almoco', 100, 0.1), item('almoco', 100, 0.2)])).toEqual({ calorias: 200, proteinaG: 0.3 })
  })

  it('separa por refeição', () => {
    const itens = [item('almoco', 1, 1), item('jantar', 2, 2), item('almoco', 3, 3)]
    expect(daRefeicao(itens, 'almoco').map((i) => i.calorias)).toEqual([1, 3])
    expect(daRefeicao(itens, 'lanche')).toEqual([])
  })
})
