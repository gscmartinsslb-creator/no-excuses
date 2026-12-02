import { segundaDaSemana, somarDias } from '../lib/datas'

export type SemanaDoGrafico = {
  /** Segunda-feira da semana (AAAA-MM-DD). */
  inicio: string
  feitos: number
  /** É a semana em curso (ainda pode mudar). */
  emCurso: boolean
  /** A pessoa pausou esta semana (não pede a meta). */
  pausada?: boolean
}

/**
 * Quantos treinos fizeste em cada uma das últimas semanas (de segunda a domingo), da mais antiga
 * para a atual. Conta um treino por dia e ignora datas futuras.
 */
export function treinosPorSemana(
  datas: readonly string[],
  hoje: string,
  quantas = 8,
  pausas: readonly string[] = [],
): SemanaDoGrafico[] {
  const pausadas = new Set(pausas.map((p) => segundaDaSemana(p)))
  const contagem = new Map<string, number>()
  for (const d of new Set(datas)) {
    if (d > hoje) continue
    const semana = segundaDaSemana(d)
    contagem.set(semana, (contagem.get(semana) ?? 0) + 1)
  }
  const atual = segundaDaSemana(hoje)
  return Array.from({ length: quantas }, (_, i) => {
    const inicio = somarDias(atual, -7 * (quantas - 1 - i))
    return { inicio, feitos: contagem.get(inicio) ?? 0, emCurso: inicio === atual, pausada: pausadas.has(inicio) }
  })
}
