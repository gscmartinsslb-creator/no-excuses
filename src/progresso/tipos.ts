/** Um treino registado: um por dia. */
export type TreinoRegistado = {
  /** AAAA-MM-DD (dia em Lisboa). */
  data: string
  /** Nome do treino do plano nesse dia, se houver. */
  planoDia: string | null
  /** Quantos exercícios diferentes têm séries registadas. */
  exercicios: number
  /** Quantas séries estão registadas. */
  series: number
}

export type SerieRegistada = {
  exercicioKey: string
  /** A partir de 1. */
  numero: number
  reps: number
  pesoKg: number
}

/** A melhor série de um exercício num treino. */
export type PontoHistorico = {
  exercicioKey: string
  data: string
  pesoKg: number
  reps: number
}

/** A nota de um exercício num dia. */
export type NotaDeExercicio = {
  exercicioKey: string
  texto: string
}

/** A nota mais recente de um exercício (antes de uma data). */
export type UltimaNota = NotaDeExercicio & {
  /** AAAA-MM-DD */
  data: string
}

/** Quantas séries se fizeram num grupo muscular numa semana. */
export type SeriesDoMusculo = {
  /** A segunda-feira da semana, AAAA-MM-DD. */
  semana: string
  grupo: string
  series: number
}

/** O limite de caracteres de uma nota (igual ao da base de dados). */
export const LIMITE_DA_NOTA = 300
