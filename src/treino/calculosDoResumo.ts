import { XP_POR_EXERCICIO_REGISTADO, XP_POR_TREINO } from '../progresso/xp'
import type { SerieRegistada } from '../progresso/tipos'

export type DadosDoResumo = {
  series: number
  exercicios: number
  /** Soma de carga × repetições (só séries com carga e que não sejam de tempo). */
  volumeKg: number
  /** XP que este treino deu (50 por treino + 5 por exercício). */
  xp: number
}

/** O resumo das séries registadas hoje. `eDeTempo` diz se um exercício se mede em segundos. */
export function resumoDoTreino(series: readonly SerieRegistada[], eDeTempo: (key: string) => boolean): DadosDoResumo {
  const exercicios = new Set(series.map((s) => s.exercicioKey))
  const volumeKg = series.reduce(
    (total, s) => (s.pesoKg > 0 && !eDeTempo(s.exercicioKey) ? total + s.pesoKg * s.reps : total),
    0,
  )
  return {
    series: series.length,
    exercicios: exercicios.size,
    volumeKg: Math.round(volumeKg * 100) / 100,
    xp: series.length === 0 ? 0 : XP_POR_TREINO + exercicios.size * XP_POR_EXERCICIO_REGISTADO,
  }
}

/** "42 min" ou "1 h 05 min". Sem hora de início, não há duração. Mínimo de 1 minuto. */
export function textoDuracao(inicio: number | null, fim: number): string | null {
  if (inicio === null || fim < inicio) return null
  const minutos = Math.max(1, Math.round((fim - inicio) / 60000))
  if (minutos < 60) return `${minutos} min`
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`
}

/** "2340 kg" (vírgula nos decimais). */
export function textoKg(valor: number): string {
  return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }).format(valor)} kg`
}
