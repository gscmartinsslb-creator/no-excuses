import { readFileSync, writeFileSync } from 'node:fs'
import { gerarSqlBiblioteca } from '../src/plano/sqlBiblioteca.ts'
import type { ExercicioBiblioteca } from '../src/plano/tipos.ts'

const lista = JSON.parse(readFileSync('src/data/biblioteca.json', 'utf-8')) as ExercicioBiblioteca[]
writeFileSync('supabase/seed/biblioteca.sql', gerarSqlBiblioteca(lista), 'utf-8')
console.log(`supabase/seed/biblioteca.sql atualizado com ${lista.length} exercícios.`)
