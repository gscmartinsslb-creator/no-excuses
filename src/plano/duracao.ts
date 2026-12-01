import type { ExercicioPlano } from './tipos'

/** Tempo médio a executar uma série (as séries de tempo, como a prancha, usam o próprio tempo). */
export const SEGUNDOS_POR_SERIE = 40
/** Tempo para trocar de máquina ou de exercício. */
export const SEGUNDOS_DE_TRANSICAO = 60

type ExercicioParaTempo = Pick<ExercicioPlano, 'exercicioKey' | 'series' | 'repsMax' | 'descansoSeg'>

/**
 * Estimativa da duração de um treino, em minutos: tempo a executar + descansos entre séries
 * + troca entre exercícios. Não inclui aquecimento.
 */
export function minutosEstimados(
  exercicios: readonly ExercicioParaTempo[],
  ehDeTempo: (exercicioKey: string) => boolean,
): number {
  let segundos = 0
  for (const e of exercicios) {
    const trabalho = ehDeTempo(e.exercicioKey) ? e.repsMax : SEGUNDOS_POR_SERIE
    segundos += e.series * trabalho + Math.max(0, e.series - 1) * e.descansoSeg + SEGUNDOS_DE_TRANSICAO
  }
  return segundos / 60
}
