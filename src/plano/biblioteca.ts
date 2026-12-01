import dados from '../data/biblioteca.json'
import type { ExercicioBiblioteca } from './tipos'

/**
 * A biblioteca de exercícios verificados. A ordem importa: dentro de cada tipo de exercício,
 * os primeiros são os preferidos pelo gerador de plano.
 */
export const BIBLIOTECA: readonly ExercicioBiblioteca[] = dados as ExercicioBiblioteca[]

const POR_KEY: ReadonlyMap<string, ExercicioBiblioteca> = new Map(BIBLIOTECA.map((e) => [e.key, e]))

export function exercicioPorKey(key: string): ExercicioBiblioteca | undefined {
  return POR_KEY.get(key)
}
