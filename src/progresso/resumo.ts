import { progressoDeXp, type ProgressoNivel } from '../lib/niveis'
import { calcularMedalhas, type Medalha } from './medalhas'
import { calcularStreak, type ResumoStreak } from './streak'
import type { TreinoRegistado } from './tipos'
import { calcularXp } from './xp'

export type Resumo = ResumoStreak & {
  xp: number
  progresso: ProgressoNivel
  /** Total de treinos registados (até hoje). */
  totalTreinos: number
  medalhas: Medalha[]
  /** O treino de hoje, se já existir. */
  treinoDeHoje: TreinoRegistado | undefined
}

/** Tudo o que o site mostra sobre o progresso, calculado a partir dos treinos registados. */
export function calcularResumo(
  treinos: readonly TreinoRegistado[],
  meta: number,
  hoje: string,
  inicio: string,
): Resumo {
  const ateHoje = treinos.filter((t) => t.data <= hoje)
  const streak = calcularStreak(
    ateHoje.map((t) => t.data),
    meta,
    hoje,
    inicio,
  )
  const xp = calcularXp(ateHoje, streak.semanasCumpridas)
  return {
    ...streak,
    xp,
    progresso: progressoDeXp(xp),
    totalTreinos: ateHoje.length,
    medalhas: calcularMedalhas({
      treinos: ateHoje.length,
      semanasCumpridas: streak.semanasCumpridas,
      semanasSeguidas: streak.semanasSeguidas,
    }),
    treinoDeHoje: ateHoje.find((t) => t.data === hoje),
  }
}
