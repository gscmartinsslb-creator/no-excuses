import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIBLIOTECA, exercicioPorKey, procurarNaBiblioteca } from './biblioteca'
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

describe('procurarNaBiblioteca', () => {
  const nenhum = new Set<string>()

  it('sem filtros devolve toda a biblioteca por ordem alfabética', () => {
    const r = procurarNaBiblioteca('', '', nenhum)
    expect(r).toHaveLength(BIBLIOTECA.length)
    const nomes = r.map((e) => e.nome)
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, 'pt')))
  })

  it('esconde os exercícios que já estão no dia', () => {
    const r = procurarNaBiblioteca('', '', new Set(['supino-plano']))
    expect(r.some((e) => e.key === 'supino-plano')).toBe(false)
    expect(r).toHaveLength(BIBLIOTECA.length - 1)
  })

  it('filtra por grupo muscular', () => {
    const r = procurarNaBiblioteca('', 'biceps', nenhum)
    expect(r.length).toBeGreaterThan(2)
    expect(r.every((e) => e.grupo === 'biceps')).toBe(true)
  })

  it('pesquisa sem ligar a acentos nem a maiúsculas, e todas as palavras têm de aparecer', () => {
    expect(procurarNaBiblioteca('GEMEOS', '', nenhum).some((e) => e.key === 'gemeos-sentado')).toBe(true)
    const r = procurarNaBiblioteca('rosca scott', '', nenhum)
    expect(r.map((e) => e.key)).toEqual(['rosca-scott'])
  })

  it('combina texto e grupo; sem resultados devolve lista vazia', () => {
    expect(procurarNaBiblioteca('rosca', 'peito', nenhum)).toEqual([])
    expect(procurarNaBiblioteca('zzzz', '', nenhum)).toEqual([])
  })

  it('os exercícios novos estão na biblioteca', () => {
    for (const chave of ['supino-halteres', 'remada-t', 'arnold-press', 'rolo-abdominal', 'elevacao-joelhos-suspenso']) {
      expect(exercicioPorKey(chave), chave).toBeDefined()
    }
  })
})
