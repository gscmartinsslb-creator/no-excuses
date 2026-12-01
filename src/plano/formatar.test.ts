import { describe, expect, it } from 'vitest'
import {
  eDeTempo,
  ehProprio,
  nomeDoExercicio,
  pesoEOpcional,
  textoReps,
  textoSeries,
  textoUltimaVez,
} from './formatar'
import type { ExercicioProprio } from './tipos'

const proprios: Record<string, ExercicioProprio> = {
  'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false, videoUrl: null },
  'u:seg': { nome: 'Prancha lenta', grupo: 'core', tempo: true, videoUrl: null },
}

describe('formatar: biblioteca', () => {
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

  it('a carga é opcional só no peso do corpo e nos exercícios de tempo', () => {
    expect(pesoEOpcional('flexoes')).toBe(true)
    expect(pesoEOpcional('prancha')).toBe(true)
    expect(pesoEOpcional('supino-plano')).toBe(false)
    expect(pesoEOpcional('rosca-martelo')).toBe(false)
    expect(pesoEOpcional('chave-desconhecida')).toBe(false)
  })

  it('"última vez" fala de kg, de repetições ou de segundos conforme o exercício', () => {
    expect(textoUltimaVez('supino-plano', 60, 8)).toBe('Última vez: 60 kg × 8')
    expect(textoUltimaVez('flexoes', 0, 12)).toBe('Última vez: 12 repetições')
    expect(textoUltimaVez('prancha', 0, 45)).toBe('Última vez: 45 s')
    expect(textoUltimaVez('prancha', 5, 45)).toBe('Última vez: 5 kg · 45 s')
  })
})

describe('formatar: exercícios próprios', () => {
  it('reconhece a chave de um exercício próprio', () => {
    expect(ehProprio('u:abc')).toBe(true)
    expect(ehProprio('supino-plano')).toBe(false)
  })

  it('usa o nome do exercício próprio, e só se conhecer a lista', () => {
    expect(nomeDoExercicio('u:abc', proprios)).toBe('Remada no TRX')
    expect(nomeDoExercicio('u:abc')).toBe('u:abc')
    expect(nomeDoExercicio('u:desconhecido', proprios)).toBe('u:desconhecido')
  })

  it('a biblioteca tem prioridade sobre um exercício próprio com a mesma chave', () => {
    expect(nomeDoExercicio('supino-plano', { 'supino-plano': proprios['u:abc']! })).toBe('Supino plano com barra')
  })

  it('exercícios próprios em segundos mostram segundos', () => {
    expect(eDeTempo('u:seg', proprios)).toBe(true)
    expect(eDeTempo('u:abc', proprios)).toBe(false)
    expect(textoSeries({ exercicioKey: 'u:seg', series: 3, repsMin: 30, repsMax: 45 }, proprios)).toBe('3 × 30-45 s')
    expect(textoSeries({ exercicioKey: 'u:abc', series: 3, repsMin: 8, repsMax: 12 }, proprios)).toBe('3 × 8-12')
    expect(textoUltimaVez('u:seg', 0, 40, proprios)).toBe('Última vez: 40 s')
  })

  it('a carga é sempre opcional nos exercícios próprios', () => {
    expect(pesoEOpcional('u:abc', proprios)).toBe(true)
    expect(pesoEOpcional('u:desconhecido', proprios)).toBe(false)
  })
})
