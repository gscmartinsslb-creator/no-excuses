import dados from '../data/biblioteca.json'
import { normalizar } from '../lib/normalizar'
import type { ExercicioBiblioteca, Grupo } from './tipos'

/**
 * A biblioteca de exercícios verificados. A ordem importa: dentro de cada tipo de exercício,
 * os primeiros são os preferidos pelo gerador de plano.
 */
export const BIBLIOTECA: readonly ExercicioBiblioteca[] = dados as ExercicioBiblioteca[]

const POR_KEY: ReadonlyMap<string, ExercicioBiblioteca> = new Map(BIBLIOTECA.map((e) => [e.key, e]))

export function exercicioPorKey(key: string): ExercicioBiblioteca | undefined {
  return POR_KEY.get(key)
}

/**
 * Os exercícios da biblioteca que se podem juntar a um dia: filtra por grupo e por texto (sem ligar a
 * acentos nem a maiúsculas; todas as palavras escritas têm de aparecer) e esconde os que já lá estão.
 * Os resultados vêm por ordem alfabética.
 */
export function procurarNaBiblioteca(
  texto: string,
  grupo: Grupo | '',
  jaNoDia: ReadonlySet<string>,
): ExercicioBiblioteca[] {
  const palavras = normalizar(texto).split(/\s+/).filter(Boolean)
  return BIBLIOTECA.filter((e) => !jaNoDia.has(e.key))
    .filter((e) => grupo === '' || e.grupo === grupo)
    .filter((e) => {
      const nome = normalizar(e.nome)
      return palavras.every((p) => nome.includes(p))
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
}
