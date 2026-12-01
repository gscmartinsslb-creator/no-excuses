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

/** Exercícios medidos em segundos (ex.: prancha): em vez de repetições regista-se o tempo. */
export function eDeTempo(key: string): boolean {
  return exercicioPorKey(key)?.tempo ?? false
}

/** Só com o peso do corpo ou medidos em tempo: a carga pode ficar em branco (conta como 0 kg). */
export function pesoEOpcional(key: string): boolean {
  const e = exercicioPorKey(key)
  return e !== undefined && (e.requer === 'corpo' || e.tempo)
}

/** "Última vez: 60 kg × 8", "Última vez: 12 repetições" ou "Última vez: 45 s". */
export function textoUltimaVez(key: string, pesoKg: number, reps: number): string {
  if (eDeTempo(key)) return pesoKg > 0 ? `Última vez: ${pesoKg} kg · ${reps} s` : `Última vez: ${reps} s`
  return pesoKg > 0 ? `Última vez: ${pesoKg} kg × ${reps}` : `Última vez: ${reps} repetições`
}
