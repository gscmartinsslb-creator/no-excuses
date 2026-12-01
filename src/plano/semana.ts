import { DIAS, proximoDia, type Dia } from '../lib/dias'
import type { DiaPlano, Plano } from './tipos'

/** 1 = segunda ... 7 = domingo. */
export function isoDoDia(dia: Dia): number {
  return DIAS.indexOf(dia) + 1
}

export function diaDeIso(iso: number): Dia {
  const dia = DIAS[iso - 1]
  if (!dia) throw new Error(`Dia da semana inválido: ${iso}`)
  return dia
}

/** O treino do plano para esse dia da semana, ou undefined se for dia de descanso. */
export function treinoDoDia(plano: Plano, dia: Dia): DiaPlano | undefined {
  const iso = isoDoDia(dia)
  return plano.dias.find((d) => d.diaSemana === iso)
}

/** Próximo dia (a partir de amanhã) com treino no plano. */
export function proximoTreino(plano: Plano, dia: Dia): { dia: Dia; treino: DiaPlano } | null {
  const proximo = proximoDia(dia, (d) => treinoDoDia(plano, d) !== undefined)
  if (!proximo) return null
  const treino = treinoDoDia(plano, proximo)
  return treino ? { dia: proximo, treino } : null
}

const NOMES_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'] as const

export function nomeCurtoDoDia(iso: number): string {
  return NOMES_CURTOS[iso - 1] ?? '?'
}
