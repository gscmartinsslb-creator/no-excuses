import { describe, expect, it } from 'vitest'
import { BIBLIOTECA, exercicioPorKey } from './biblioteca'
import { minutosEstimados } from './duracao'
import { diasPadrao, gerarPlano } from './gerador'
import {
  DIAS_POR_SEMANA,
  DURACOES,
  EQUIPAMENTOS,
  NIVEIS,
  OBJETIVOS,
  type DiasPorSemana,
  type Equipamento,
  type Nivel,
  type RespostasPlano,
} from './tipos'

const RANK_REQ = { corpo: 0, halteres: 1, ginasio: 2 } as const
const RANK_EQUIP: Record<Equipamento, number> = { casa: 0, halteres: 1, ginasio: 2 }
const RANK_NIVEL: Record<Nivel, number> = { iniciante: 0, intermedio: 1, avancado: 2 }

function respostas(parcial: Partial<RespostasPlano> = {}): RespostasPlano {
  const diasPorSemana: DiasPorSemana = parcial.diasPorSemana ?? 3
  return {
    objetivo: 'musculo',
    nivel: 'intermedio',
    equipamento: 'ginasio',
    duracaoMin: 60,
    diasPorSemana,
    diasSemana: diasPadrao(diasPorSemana),
    ...parcial,
  }
}

/** Todas as combinações possíveis do questionário (5 × 3 × 3 × 4 × 4 = 720). */
function todasAsCombinacoes(): RespostasPlano[] {
  const lista: RespostasPlano[] = []
  for (const diasPorSemana of DIAS_POR_SEMANA)
    for (const nivel of NIVEIS)
      for (const equipamento of EQUIPAMENTOS)
        for (const duracaoMin of DURACOES)
          for (const objetivo of OBJETIVOS)
            lista.push(respostas({ diasPorSemana, nivel, equipamento, duracaoMin, objetivo }))
  return lista
}

function descrever(r: RespostasPlano): string {
  return `${r.diasPorSemana}d/${r.nivel}/${r.equipamento}/${r.duracaoMin}min/${r.objetivo}`
}

describe('gerarPlano: todas as 720 combinações do questionário', () => {
  const combinacoes = todasAsCombinacoes()

  it('testa mesmo as 720 combinações', () => {
    expect(combinacoes).toHaveLength(720)
  })

  it('devolve o número certo de dias, nos dias da semana escolhidos', () => {
    for (const r of combinacoes) {
      const plano = gerarPlano(r, BIBLIOTECA)
      expect(plano.dias, descrever(r)).toHaveLength(r.diasPorSemana)
      expect(plano.dias.map((d) => d.diaSemana), descrever(r)).toEqual([...r.diasSemana].sort((a, b) => a - b))
      expect(plano.dias.map((d) => d.posicao), descrever(r)).toEqual(plano.dias.map((_, i) => i + 1))
    }
  })

  it('nenhum dia fica vazio: pelo menos 3 exercícios, e nunca mais do que a duração permite', () => {
    const maximo = { 30: 4, 45: 5, 60: 6, 90: 7 } as const
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        expect(dia.exercicios.length, `${descrever(r)} ${dia.nome}`).toBeGreaterThanOrEqual(3)
        expect(dia.exercicios.length, `${descrever(r)} ${dia.nome}`).toBeLessThanOrEqual(maximo[r.duracaoMin])
      }
    }
  })

  it('só usa exercícios que existem, que o equipamento permite e que o nível aguenta', () => {
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        for (const e of dia.exercicios) {
          const base = exercicioPorKey(e.exercicioKey)
          expect(base, `${descrever(r)} ${e.exercicioKey}`).toBeDefined()
          expect(RANK_REQ[base!.requer], `${descrever(r)} ${e.exercicioKey} (material)`).toBeLessThanOrEqual(
            RANK_EQUIP[r.equipamento],
          )
          expect(RANK_NIVEL[base!.nivelMin], `${descrever(r)} ${e.exercicioKey} (nível)`).toBeLessThanOrEqual(
            RANK_NIVEL[r.nivel],
          )
        }
      }
    }
  })

  it('não repete exercícios no mesmo dia', () => {
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        const chaves = dia.exercicios.map((e) => e.exercicioKey)
        expect(new Set(chaves).size, `${descrever(r)} ${dia.nome}`).toBe(chaves.length)
      }
    }
  })

  it('as séries, repetições e descansos são sempre valores sensatos', () => {
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        for (const e of dia.exercicios) {
          const contexto = `${descrever(r)} ${e.exercicioKey}`
          expect(Number.isInteger(e.series), contexto).toBe(true)
          expect(e.series, contexto).toBeGreaterThanOrEqual(2)
          expect(e.series, contexto).toBeLessThanOrEqual(5)
          expect(e.repsMin, contexto).toBeGreaterThanOrEqual(3)
          expect(e.repsMax, contexto).toBeGreaterThanOrEqual(e.repsMin)
          expect(e.repsMax, contexto).toBeLessThanOrEqual(45)
          expect(e.descansoSeg, contexto).toBeGreaterThanOrEqual(30)
          expect(e.descansoSeg, contexto).toBeLessThanOrEqual(180)
        }
      }
    }
  })

  it('cada dia tem pelo menos um exercício composto ou de core (nunca só isolamentos)', () => {
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        const temBase = dia.exercicios.some((e) => {
          const base = exercicioPorKey(e.exercicioKey)!
          return base.composto || base.grupo === 'core'
        })
        expect(temBase, `${descrever(r)} ${dia.nome}`).toBe(true)
      }
    }
  })

  it('a semana cobre peito, costas e pernas em todas as combinações', () => {
    for (const r of combinacoes) {
      const grupos = new Set(
        gerarPlano(r, BIBLIOTECA).dias.flatMap((d) => d.exercicios.map((e) => exercicioPorKey(e.exercicioKey)!.grupo)),
      )
      expect(grupos.has('costas'), `${descrever(r)} costas`).toBe(true)
      const empurra = grupos.has('peito') || grupos.has('ombros') || grupos.has('triceps')
      expect(empurra, `${descrever(r)} empurrar`).toBe(true)
      const pernas = grupos.has('quadriceps') || grupos.has('posterior') || grupos.has('gluteos')
      expect(pernas, `${descrever(r)} pernas`).toBe(true)
    }
  })

  it('os exercícios de tempo (prancha) têm tempos e não repetições', () => {
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        for (const e of dia.exercicios) {
          if (exercicioPorKey(e.exercicioKey)!.tempo) {
            expect(e.repsMin, `${descrever(r)} ${e.exercicioKey}`).toBeGreaterThanOrEqual(20)
          }
        }
      }
    }
  })

  it('cada treino cabe no tempo escolhido (no máximo 10% acima), em todas as combinações', () => {
    const ehDeTempo = (key: string) => exercicioPorKey(key)?.tempo ?? false
    for (const r of combinacoes) {
      for (const dia of gerarPlano(r, BIBLIOTECA).dias) {
        const minutos = minutosEstimados(dia.exercicios, ehDeTempo)
        expect(minutos, `${descrever(r)} ${dia.nome}: ${minutos.toFixed(0)} min`).toBeLessThanOrEqual(r.duracaoMin * 1.1)
      }
    }
  })

  it('é determinístico: as mesmas respostas dão sempre o mesmo plano', () => {
    for (const r of combinacoes.filter((_, i) => i % 7 === 0)) {
      expect(gerarPlano(r, BIBLIOTECA)).toEqual(gerarPlano(r, BIBLIOTECA))
    }
  })
})

describe('gerarPlano: regras da divisão', () => {
  const nomes = (r: RespostasPlano) => gerarPlano(r, BIBLIOTECA).dias.map((d) => d.nome)

  it('2 dias: corpo inteiro A e B', () => {
    expect(nomes(respostas({ diasPorSemana: 2 }))).toEqual(['Corpo inteiro A', 'Corpo inteiro B'])
  })

  it('3 dias: empurrar, puxar e pernas', () => {
    expect(nomes(respostas({ diasPorSemana: 3 }))).toEqual(['Empurrar', 'Puxar', 'Pernas'])
  })

  it('4 dias: superior e inferior, duas vezes', () => {
    expect(nomes(respostas({ diasPorSemana: 4 }))).toEqual(['Superior A', 'Inferior A', 'Superior B', 'Inferior B'])
  })

  it('5 dias: empurrar, puxar, pernas, superior, inferior', () => {
    expect(nomes(respostas({ diasPorSemana: 5 }))).toEqual(['Empurrar', 'Puxar', 'Pernas', 'Superior', 'Inferior'])
  })

  it('6 dias: empurrar, puxar e pernas, duas vezes', () => {
    expect(nomes(respostas({ diasPorSemana: 6 }))).toEqual([
      'Empurrar A',
      'Puxar A',
      'Pernas A',
      'Empurrar B',
      'Puxar B',
      'Pernas B',
    ])
  })

  it('a segunda ocorrência do mesmo tipo de dia usa exercícios diferentes quando há opções', () => {
    const plano = gerarPlano(respostas({ diasPorSemana: 4, nivel: 'intermedio', equipamento: 'ginasio' }), BIBLIOTECA)
    const [superiorA, , superiorB] = plano.dias
    const a = new Set(superiorA!.exercicios.map((e) => e.exercicioKey))
    const comuns = superiorB!.exercicios.filter((e) => a.has(e.exercicioKey))
    expect(comuns.length).toBeLessThan(superiorB!.exercicios.length / 2)
  })
})

describe('gerarPlano: ajustes por objetivo, nível e duração', () => {
  function primeiroComposto(r: RespostasPlano) {
    const plano = gerarPlano(r, BIBLIOTECA)
    const dia = plano.dias[0]!
    return dia.exercicios.find((e) => exercicioPorKey(e.exercicioKey)!.composto)!
  }

  it('força: poucas repetições e descansos longos', () => {
    const e = primeiroComposto(respostas({ objetivo: 'forca', nivel: 'intermedio' }))
    expect(e.repsMax).toBeLessThanOrEqual(6)
    expect(e.descansoSeg).toBeGreaterThanOrEqual(120)
  })

  it('músculo: repetições médias', () => {
    const e = primeiroComposto(respostas({ objetivo: 'musculo', nivel: 'intermedio' }))
    expect([e.repsMin, e.repsMax]).toEqual([6, 10])
  })

  it('perder gordura: descansos curtos', () => {
    const e = primeiroComposto(respostas({ objetivo: 'perder-gordura' }))
    expect(e.descansoSeg).toBeLessThanOrEqual(60)
  })

  it('iniciantes têm menos séries do que avançados', () => {
    const iniciante = primeiroComposto(respostas({ nivel: 'iniciante' }))
    const avancado = primeiroComposto(respostas({ nivel: 'avancado' }))
    expect(iniciante.series).toBeLessThan(avancado.series)
  })

  it('saúde nunca passa de 3 séries', () => {
    for (const nivel of NIVEIS) {
      for (const dia of gerarPlano(respostas({ objetivo: 'saude', nivel }), BIBLIOTECA).dias) {
        for (const e of dia.exercicios) expect(e.series).toBeLessThanOrEqual(3)
      }
    }
  })

  it('sessões mais longas têm mais exercícios', () => {
    const tamanho = (duracaoMin: 30 | 90) => gerarPlano(respostas({ duracaoMin }), BIBLIOTECA).dias[0]!.exercicios.length
    expect(tamanho(30)).toBeLessThan(tamanho(90))
  })

  it('em casa, sem material, só aparecem exercícios de peso corporal', () => {
    for (const dia of gerarPlano(respostas({ equipamento: 'casa', nivel: 'avancado', diasPorSemana: 6 }), BIBLIOTECA).dias) {
      for (const e of dia.exercicios) expect(exercicioPorKey(e.exercicioKey)!.requer).toBe('corpo')
    }
  })

  it('o dia de empurrar nunca leva exercícios de puxar (ombro posterior), mesmo em casa', () => {
    const proibidos = ['face-pull', 'elevacoes-posteriores', 'elevacao-t-deitado']
    for (const equipamento of EQUIPAMENTOS) {
      for (const nivel of NIVEIS) {
        for (const duracaoMin of DURACOES) {
          const plano = gerarPlano(respostas({ diasPorSemana: 3, equipamento, nivel, duracaoMin }), BIBLIOTECA)
          const empurrar = plano.dias.find((d) => d.nome === 'Empurrar')!
          for (const e of empurrar.exercicios) expect(proibidos).not.toContain(e.exercicioKey)
        }
      }
    }
  })

  it('o ginásio dá prioridade a exercícios com carga livre para quem já tem nível', () => {
    const plano = gerarPlano(respostas({ nivel: 'intermedio', equipamento: 'ginasio', diasPorSemana: 3 }), BIBLIOTECA)
    expect(plano.dias[0]!.exercicios[0]!.exercicioKey).toBe('supino-plano')
    expect(plano.dias[2]!.exercicios[0]!.exercicioKey).toBe('agachamento-barra')
  })

  it('iniciantes no ginásio não recebem exercícios técnicos de nível superior', () => {
    for (const dia of gerarPlano(respostas({ nivel: 'iniciante', diasPorSemana: 5 }), BIBLIOTECA).dias) {
      for (const e of dia.exercicios) {
        expect(['supino-plano', 'agachamento-barra', 'peso-morto', 'barra-fixa']).not.toContain(e.exercicioKey)
      }
    }
  })
})

describe('gerarPlano: respeitar o tempo disponível', () => {
  const ehDeTempo = (key: string) => exercicioPorKey(key)?.tempo ?? false

  it('um treino de força curto é encurtado, mantendo pelo menos 3 exercícios', () => {
    const plano = gerarPlano(
      respostas({ objetivo: 'forca', nivel: 'avancado', diasPorSemana: 3, duracaoMin: 30 }),
      BIBLIOTECA,
    )
    for (const dia of plano.dias) {
      expect(dia.exercicios.length).toBeGreaterThanOrEqual(3)
      expect(minutosEstimados(dia.exercicios, ehDeTempo)).toBeLessThanOrEqual(33)
    }
  })

  it('quando o treino já cabe, não é alterado (o plano do Guilherme mantém 6 exercícios com 4 séries)', () => {
    const plano = gerarPlano(
      respostas({ objetivo: 'forca', nivel: 'intermedio', diasPorSemana: 2, diasSemana: [2, 4], duracaoMin: 60 }),
      BIBLIOTECA,
    )
    expect(plano.dias.map((d) => d.exercicios.length)).toEqual([6, 6])
    expect(plano.dias[0]!.exercicios.filter((e) => e.series === 4)).toHaveLength(5)
    expect(plano.dias[0]!.exercicios.every((e) => e.descansoSeg === 150 || ehDeTempo(e.exercicioKey))).toBe(true)
  })

  it('tira os exercícios do fim da lista, não os do princípio (os de base ficam)', () => {
    const longo = gerarPlano(respostas({ objetivo: 'forca', diasPorSemana: 3, duracaoMin: 90 }), BIBLIOTECA)
    const curto = gerarPlano(respostas({ objetivo: 'forca', diasPorSemana: 3, duracaoMin: 30 }), BIBLIOTECA)
    for (let i = 0; i < 3; i++) {
      const k = (p: typeof longo) => p.dias[i]!.exercicios.map((e) => e.exercicioKey)
      expect(k(curto)[0]).toBe(k(longo)[0])
    }
  })

  it('a duração estimada é igual ou menor com menos tempo disponível', () => {
    const minutos = (duracaoMin: 30 | 45 | 60 | 90) =>
      gerarPlano(respostas({ objetivo: 'forca', diasPorSemana: 3, duracaoMin }), BIBLIOTECA).dias.map((d) =>
        minutosEstimados(d.exercicios, ehDeTempo),
      )
    const m30 = minutos(30)
    const m90 = minutos(90)
    m30.forEach((m, i) => expect(m).toBeLessThanOrEqual(m90[i]!))
  })
})

describe('gerarPlano: respostas inválidas', () => {
  it('recusa um número de dias diferente do escolhido', () => {
    expect(() => gerarPlano(respostas({ diasPorSemana: 3, diasSemana: [1, 3] }), BIBLIOTECA)).toThrow(/exatamente 3/)
  })

  it('recusa dias repetidos', () => {
    expect(() => gerarPlano(respostas({ diasPorSemana: 3, diasSemana: [1, 1, 3] }), BIBLIOTECA)).toThrow(/repetir/)
  })

  it('recusa dias fora do intervalo 1 a 7', () => {
    expect(() => gerarPlano(respostas({ diasPorSemana: 2, diasSemana: [0, 3] }), BIBLIOTECA)).toThrow(/1 \(segunda\)/)
    expect(() => gerarPlano(respostas({ diasPorSemana: 2, diasSemana: [3, 8] }), BIBLIOTECA)).toThrow(/1 \(segunda\)/)
    expect(() => gerarPlano(respostas({ diasPorSemana: 2, diasSemana: [1.5, 3] }), BIBLIOTECA)).toThrow(/1 \(segunda\)/)
  })

  it('recusa valores que não existem no questionário', () => {
    expect(() => gerarPlano({ ...respostas(), objetivo: 'voar' as never }, BIBLIOTECA)).toThrow(/Objetivo/)
    expect(() => gerarPlano({ ...respostas(), nivel: 'mestre' as never }, BIBLIOTECA)).toThrow(/Nível/)
    expect(() => gerarPlano({ ...respostas(), equipamento: 'lua' as never }, BIBLIOTECA)).toThrow(/Equipamento/)
    expect(() => gerarPlano({ ...respostas(), duracaoMin: 17 as never }, BIBLIOTECA)).toThrow(/Duração/)
    expect(() => gerarPlano({ ...respostas(), diasPorSemana: 9 as never }, BIBLIOTECA)).toThrow(/Dias por semana/)
  })

  it('aceita os dias escolhidos por qualquer ordem', () => {
    const plano = gerarPlano(respostas({ diasPorSemana: 3, diasSemana: [5, 1, 3] }), BIBLIOTECA)
    expect(plano.dias.map((d) => d.diaSemana)).toEqual([1, 3, 5])
  })
})

describe('diasPadrao', () => {
  it('devolve sempre tantos dias quantos pedidos, sem repetir', () => {
    for (const n of DIAS_POR_SEMANA) {
      const dias = diasPadrao(n)
      expect(dias).toHaveLength(n)
      expect(new Set(dias).size).toBe(n)
      expect(dias.every((d) => d >= 1 && d <= 7)).toBe(true)
    }
  })

  it('para 2 treinos sugere terça e quinta', () => {
    expect(diasPadrao(2)).toEqual([2, 4])
  })
})
