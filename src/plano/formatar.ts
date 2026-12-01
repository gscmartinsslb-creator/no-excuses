import { exercicioPorKey } from './biblioteca'
import type { ExercicioPlano } from './tipos'

/** "8-12", "5" ou "30-45 s" (para exercícios medidos em tempo, como a prancha). */
export function textoReps(e: Pick<ExercicioPlano, 'exercicioKey' | 'repsMin' | 'repsMax'>): string {
  const intervalo = e.repsMin === e.repsMax ? `${e.repsMin}` : `${e.repsMin}-${e.repsMax}`
  return exercicioPorKey(e.exercicioKey)?.tempo ? `${intervalo} s` : intervalo
}

/** O nome em português do exercício, ou a própria chave se por engano não existir. */
export function nomeDoExercicio(key: string): string {
  return exercicioPorKey(key)?.nome ?? key
}

/** "3 × 8-12" */
export function textoSeries(e: Pick<ExercicioPlano, 'exercicioKey' | 'series' | 'repsMin' | 'repsMax'>): string {
  return `${e.series} × ${textoReps(e)}`
}
