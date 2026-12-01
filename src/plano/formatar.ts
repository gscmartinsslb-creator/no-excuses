import { exercicioPorKey } from './biblioteca'
import type { ExercicioPlano, ExercicioProprio } from './tipos'

/** Os exercícios próprios do plano, pela chave "u:<id>". Opcional: sem ele só se conhece a biblioteca. */
export type Proprios = Readonly<Record<string, ExercicioProprio>> | undefined

/** É um exercício criado pelo utilizador (e não da biblioteca)? */
export function ehProprio(key: string): boolean {
  return key.startsWith('u:')
}

/** Exercícios medidos em segundos (ex.: prancha): em vez de repetições regista-se o tempo. */
export function eDeTempo(key: string, proprios?: Proprios): boolean {
  return exercicioPorKey(key)?.tempo ?? proprios?.[key]?.tempo ?? false
}

/** O nome em português do exercício, ou a própria chave se por engano não existir. */
export function nomeDoExercicio(key: string, proprios?: Proprios): string {
  return exercicioPorKey(key)?.nome ?? proprios?.[key]?.nome ?? key
}

/**
 * A carga pode ficar em branco (conta como 0 kg) nos exercícios só com o peso do corpo, medidos em
 * tempo e em todos os exercícios próprios (não sabemos se usam peso).
 */
export function pesoEOpcional(key: string, proprios?: Proprios): boolean {
  const e = exercicioPorKey(key)
  if (e) return e.requer === 'corpo' || e.tempo
  return proprios?.[key] !== undefined
}

/** "8-12", "5" ou "30-45 s" (para exercícios medidos em tempo, como a prancha). */
export function textoReps(
  e: Pick<ExercicioPlano, 'exercicioKey' | 'repsMin' | 'repsMax'>,
  proprios?: Proprios,
): string {
  const intervalo = e.repsMin === e.repsMax ? `${e.repsMin}` : `${e.repsMin}-${e.repsMax}`
  return eDeTempo(e.exercicioKey, proprios) ? `${intervalo} s` : intervalo
}

/** "3 × 8-12" */
export function textoSeries(
  e: Pick<ExercicioPlano, 'exercicioKey' | 'series' | 'repsMin' | 'repsMax'>,
  proprios?: Proprios,
): string {
  return `${e.series} × ${textoReps(e, proprios)}`
}

/** "Última vez: 60 kg × 8", "Última vez: 12 repetições" ou "Última vez: 45 s". */
export function textoUltimaVez(key: string, pesoKg: number, reps: number, proprios?: Proprios): string {
  if (eDeTempo(key, proprios)) return pesoKg > 0 ? `Última vez: ${pesoKg} kg · ${reps} s` : `Última vez: ${reps} s`
  return pesoKg > 0 ? `Última vez: ${pesoKg} kg × ${reps}` : `Última vez: ${reps} repetições`
}
