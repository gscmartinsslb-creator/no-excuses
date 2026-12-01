/** "1 treino seguido", "3 treinos seguidos". */
export function textoStreak(streak: number): string {
  return streak === 1 ? '1 treino seguido' : `${streak} treinos seguidos`
}

export function textoTreinos(n: number): string {
  return n === 1 ? '1 treino' : `${n} treinos`
}
