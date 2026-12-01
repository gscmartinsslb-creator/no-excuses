import type { TreinoRegistado } from './tipos'

export const XP_POR_TREINO = 50
export const XP_POR_EXERCICIO_REGISTADO = 5
export const XP_POR_SEMANA_CUMPRIDA = 20

/** XP total, calculado sempre a partir dos treinos (nunca guardado, para nunca ficar desencontrado). */
export function calcularXp(
  treinos: readonly Pick<TreinoRegistado, 'exercicios'>[],
  semanasCumpridas: number,
): number {
  const exercicios = treinos.reduce((total, t) => total + Math.max(0, t.exercicios), 0)
  return (
    treinos.length * XP_POR_TREINO +
    exercicios * XP_POR_EXERCICIO_REGISTADO +
    Math.max(0, semanasCumpridas) * XP_POR_SEMANA_CUMPRIDA
  )
}
