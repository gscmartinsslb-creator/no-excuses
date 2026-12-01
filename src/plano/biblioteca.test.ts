import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIBLIOTECA, exercicioPorKey } from './biblioteca'
import { gerarSqlBiblioteca } from './sqlBiblioteca'
import { GRUPOS, MOVIMENTOS, NIVEIS, REQUISITOS } from './tipos'

describe('biblioteca de exercícios', () => {
  it('tem exercícios suficientes', () => {
    expect(BIBLIOTECA.length).toBeGreaterThanOrEqual(55)
  })

  it('cada chave é única e tem o formato esperado pela base de dados', () => {
    const chaves = BIBLIOTECA.map((e) => e.key)
    expect(new Set(chaves).size).toBe(chaves.length)
    for (const chave of chaves) {
      expect(chave).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  it('os nomes são únicos e não estão vazios', () => {
    const nomes = BIBLIOTECA.map((e) => e.nome.trim())
    expect(nomes.every((n) => n.length > 0)).toBe(true)
    expect(new Set(nomes).size).toBe(nomes.length)
  })

  it('todos os campos usam valores válidos', () => {
    for (const e of BIBLIOTECA) {
      expect(GRUPOS, e.key).toContain(e.grupo)
      expect(MOVIMENTOS, e.key).toContain(e.movimento)
      expect(REQUISITOS, e.key).toContain(e.requer)
      expect(NIVEIS, e.key).toContain(e.nivelMin)
      expect(typeof e.composto, e.key).toBe('boolean')
      expect(typeof e.tempo, e.key).toBe('boolean')
    }
  })

  it('todos os grupos musculares têm pelo menos 2 exercícios', () => {
    for (const grupo of GRUPOS) {
      expect(BIBLIOTECA.filter((e) => e.grupo === grupo).length, grupo).toBeGreaterThanOrEqual(2)
    }
  })

  it('cada nível de material tem exercícios de empurrar, puxar e pernas para iniciantes', () => {
    for (const requer of REQUISITOS) {
      const iniciantes = BIBLIOTECA.filter((e) => e.nivelMin === 'iniciante' && e.requer === requer)
      expect(iniciantes.length, requer).toBeGreaterThan(0)
    }
  })

  it('exercicioPorKey encontra um exercício e devolve undefined se não existir', () => {
    expect(exercicioPorKey('supino-plano')?.nome).toBe('Supino plano com barra')
    expect(exercicioPorKey('nao-existe')).toBeUndefined()
  })

  it('o ficheiro SQL da base de dados está sincronizado com a biblioteca', () => {
    const ficheiro = readFileSync('supabase/seed/biblioteca.sql', 'utf-8').replace(/\r\n/g, '\n')
    expect(ficheiro, 'Corre "npm run gerar:biblioteca" para atualizar o SQL').toBe(gerarSqlBiblioteca(BIBLIOTECA))
  })
})
