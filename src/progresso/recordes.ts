import type { PontoHistorico } from './tipos'

/** Um recorde de carga: a primeira vez que levantaste mais do que em todos os treinos anteriores. */
export type Recorde = {
  exercicioKey: string
  /** AAAA-MM-DD do treino em que bateste o recorde. */
  data: string
  pesoKg: number
  reps: number
  /** O recorde que tinhas antes. */
  anteriorKg: number
}

/**
 * Recordes de carga, do mais recente para o mais antigo.
 * Regras:
 *  - só contam séries com carga (peso do corpo e tempo ficam de fora);
 *  - a primeira vez que fazes um exercício não é recorde, só fixa o ponto de partida;
 *  - é recorde quando a carga é MAIOR do que a melhor de todos os treinos anteriores (igualar não conta);
 *  - é um recorde por exercício e por treino, mesmo que tenhas batido várias vezes no mesmo dia.
 */
export function calcularRecordes(pontos: readonly PontoHistorico[]): Recorde[] {
  const porExercicio = new Map<string, PontoHistorico[]>()
  for (const p of pontos) {
    if (!(p.pesoKg > 0)) continue
    const lista = porExercicio.get(p.exercicioKey)
    if (lista) lista.push(p)
    else porExercicio.set(p.exercicioKey, [p])
  }

  const recordes: Recorde[] = []
  for (const [exercicioKey, lista] of porExercicio) {
    // Dentro do mesmo dia fica só a melhor carga (se vierem várias linhas do mesmo treino).
    const melhorPorDia = new Map<string, PontoHistorico>()
    for (const p of lista) {
      const atual = melhorPorDia.get(p.data)
      if (!atual || p.pesoKg > atual.pesoKg || (p.pesoKg === atual.pesoKg && p.reps > atual.reps)) {
        melhorPorDia.set(p.data, p)
      }
    }
    const porData = [...melhorPorDia.values()].sort((a, b) => a.data.localeCompare(b.data))

    let melhor: number | null = null
    for (const p of porData) {
      if (melhor !== null && p.pesoKg > melhor) {
        recordes.push({ exercicioKey, data: p.data, pesoKg: p.pesoKg, reps: p.reps, anteriorKg: melhor })
      }
      melhor = melhor === null ? p.pesoKg : Math.max(melhor, p.pesoKg)
    }
  }

  return recordes.sort((a, b) => b.data.localeCompare(a.data) || a.exercicioKey.localeCompare(b.exercicioKey))
}

/** O recorde atual de um exercício (a maior carga de sempre) e quando foi. */
export function melhorCarga(
  pontos: readonly PontoHistorico[],
  exercicioKey: string,
): { pesoKg: number; data: string } | null {
  let melhor: { pesoKg: number; data: string } | null = null
  for (const p of pontos) {
    if (p.exercicioKey !== exercicioKey || !(p.pesoKg > 0)) continue
    // Em empate, fica a data mais antiga: foi quando o recorde nasceu.
    if (!melhor || p.pesoKg > melhor.pesoKg || (p.pesoKg === melhor.pesoKg && p.data < melhor.data)) {
      melhor = { pesoKg: p.pesoKg, data: p.data }
    }
  }
  return melhor
}
