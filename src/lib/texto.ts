import type { SemanaAtual } from '../progresso/streak'

/** "1 treino seguido", "3 treinos seguidos". */
export function textoStreak(streak: number): string {
  return streak === 1 ? '1 treino seguido' : `${streak} treinos seguidos`
}

export function textoTreinos(n: number): string {
  return n === 1 ? '1 treino' : `${n} treinos`
}

function textoDias(n: number): string {
  return n === 1 ? '1 dia' : `${n} dias`
}

/** A frase que explica como está a semana (ou nada, se não houver nada a dizer). */
export function textoSemana(s: SemanaAtual): string {
  if (s.pausada) return 'Semana de pausa: o streak está congelado e não precisas de cumprir a meta. Volta na segunda-feira.'
  if (s.estado === 'cumprida') return 'Meta da semana cumprida.'
  if (s.protegida && (s.estado === 'perdida' || s.estado === 'no-limite')) {
    return 'Esta é a tua semana de arranque: mesmo que não cumpras a meta, não perdes o streak.'
  }
  switch (s.estado) {
    case 'perdida':
      return 'Já não dá para cumprir a meta desta semana. O streak recomeça na próxima segunda-feira.'
    case 'no-limite':
      return `${s.faltam === 1 ? 'Falta' : 'Faltam'} ${textoTreinos(s.faltam)} e só ${s.diasDisponiveis === 1 ? 'resta' : 'restam'} ${textoDias(s.diasDisponiveis)}: não podes falhar nenhum.`
    case 'a-tempo':
      return `${s.faltam === 1 ? 'Falta' : 'Faltam'} ${textoTreinos(s.faltam)} esta semana.`
  }
}
