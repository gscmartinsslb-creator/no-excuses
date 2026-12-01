import type { ExercicioBiblioteca } from './tipos'

function texto(valor: string): string {
  return `'${valor.replace(/'/g, "''")}'`
}

/**
 * Gera o SQL que coloca a biblioteca na base de dados. O ficheiro supabase/seed/biblioteca.sql
 * é produzido por esta função (npm run gerar:biblioteca) e um teste garante que está atualizado.
 */
export function gerarSqlBiblioteca(lista: readonly ExercicioBiblioteca[]): string {
  const linhas = lista.map(
    (e) =>
      `  (${texto(e.key)}, ${texto(e.nome)}, ${texto(e.grupo)}, ${texto(e.movimento)}, ${texto(e.requer)}, ` +
      `${texto(e.nivelMin)}, ${e.composto}, ${e.tempo})`,
  )
  return [
    '-- GERADO por "npm run gerar:biblioteca" a partir de src/data/biblioteca.json. Não editar à mão.',
    'insert into public.exercise_library',
    '  (key, name_pt, muscle_group, movement, requires, min_level, is_compound, is_timed)',
    'values',
    linhas.join(',\n'),
    'on conflict (key) do update set',
    '  name_pt = excluded.name_pt,',
    '  muscle_group = excluded.muscle_group,',
    '  movement = excluded.movement,',
    '  requires = excluded.requires,',
    '  min_level = excluded.min_level,',
    '  is_compound = excluded.is_compound,',
    '  is_timed = excluded.is_timed;',
    '',
  ].join('\n')
}
