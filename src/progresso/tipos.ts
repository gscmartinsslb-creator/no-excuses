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
