import { progressoDeXp, type ProgressoNivel } from '../lib/niveis'
import { calcularMedalhas, type Medalha } from './medalhas'
import { calcularRecordes, type Recorde } from './recordes'
import { treinosPorSemana, type SemanaDoGrafico } from './semanas'
import { calcularStreak, metaDaSemana, type MetaDoPlano, type ResumoStreak } from './streak'
import type { PontoHistorico, TreinoRegistado } from './tipos'
import { calcularXp } from './xp'

export type Resumo = ResumoStreak & {
  xp: number
  progresso: ProgressoNivel
  /** Total de treinos registados (até hoje). */
  totalTreinos: number
  medalhas: Medalha[]
  /** Os recordes de carga, do mais recente para o mais antigo. null = não foi possível carregar as cargas. */
  recordes: Recorde[] | null
  /** Os treinos de cada uma das últimas 8 semanas (para o gráfico). */
  semanas: SemanaDoGrafico[]
  /** O treino de hoje, se já existir. */
  treinoDeHoje: TreinoRegistado | undefined
}

/**
 * Tudo o que o site mostra sobre o progresso, calculado a partir dos treinos registados
 * e (para os recordes) do histórico de cargas. `cargas` null = não se conseguiu carregar.
 */
export function calcularResumo(
  treinos: readonly TreinoRegistado[],
  meta: number,
  hoje: string,
  inicio: string,
  cargas: readonly PontoHistorico[] | null = null,
  pausas: readonly string[] = [],
  /** Histórico de planos: cada semana usa a meta do plano ativo na sua segunda-feira. */
  metas: readonly MetaDoPlano[] = [],
): Resumo {
  const ateHoje = treinos.filter((t) => t.data <= hoje)
  const streak = calcularStreak(
    ateHoje.map((t) => t.data),
    meta,
    hoje,
    inicio,
    pausas,
    metas,
  )
  const xp = calcularXp(ateHoje, streak.semanasCumpridas)
  const recordes = cargas ? calcularRecordes(cargas.filter((p) => p.data <= hoje)) : null
  return {
    ...streak,
    xp,
    progresso: progressoDeXp(xp),
    totalTreinos: ateHoje.length,
    medalhas: calcularMedalhas({
      treinos: ateHoje.length,
      semanasCumpridas: streak.semanasCumpridas,
      semanasSeguidas: streak.semanasSeguidas,
      recordes: recordes ? recordes.length : null,
    }),
    recordes,
    semanas: treinosPorSemana(
      ateHoje.map((t) => t.data),
      hoje,
      8,
      pausas,
      (segunda) => metaDaSemana(segunda, metas, meta),
      inicio,
    ),
    treinoDeHoje: ateHoje.find((t) => t.data === hoje),
  }
}
