import { describe, expect, it } from 'vitest'
import { nomeDoExercicio, textoReps, textoSeries } from './formatar'

describe('formatar', () => {
  it('mostra intervalos de repetições', () => {
    expect(textoReps({ exercicioKey: 'supino-plano', repsMin: 6, repsMax: 10 })).toBe('6-10')
  })

  it('mostra um número só quando o mínimo e o máximo coincidem', () => {
    expect(textoReps({ exercicioKey: 'supino-plano', repsMin: 5, repsMax: 5 })).toBe('5')
  })

  it('acrescenta "s" aos exercícios medidos em tempo', () => {
    expect(textoReps({ exercicioKey: 'prancha', repsMin: 30, repsMax: 45 })).toBe('30-45 s')
  })

  it('junta séries e repetições', () => {
    expect(textoSeries({ exercicioKey: 'supino-plano', series: 4, repsMin: 6, repsMax: 8 })).toBe('4 × 6-8')
  })

  it('devolve o nome em português, ou a chave se o exercício não existir', () => {
    expect(nomeDoExercicio('supino-plano')).toBe('Supino plano com barra')
    expect(nomeDoExercicio('chave-desconhecida')).toBe('chave-desconhecida')
  })
})
