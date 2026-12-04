import { segundaDaSemana, somarDias } from '../lib/datas'

export type SemanaDoGrafico = {
  /** Segunda-feira da semana (AAAA-MM-DD). */
  inicio: string
  feitos: number
  /** É a semana em curso (ainda pode mudar). */
  emCurso: boolean
  /** A pessoa pausou esta semana (não pede a meta). */
  pausada?: boolean
  /** É uma semana anterior ao arranque (antes de a conta existir): não pede meta nem conta como falhada. */
  anterior?: boolean
  /** A meta desta semana (quem mudou de plano pode ter metas diferentes em semanas diferentes). */
  meta?: number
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
  /** Meta de cada semana (pela segunda-feira). Sem isto, as semanas não levam meta e o gráfico usa a atual. */
  metaDe?: (segunda: string) => number,
  /** Dia de arranque: as semanas inteiras antes dele ficam marcadas como `anterior`. */
  arranque?: string,
): SemanaDoGrafico[] {
  const primeira = arranque ? segundaDaSemana(arranque) : null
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
    const semana: SemanaDoGrafico = { inicio, feitos: contagem.get(inicio) ?? 0, emCurso: inicio === atual, pausada: pausadas.has(inicio) }
    if (primeira !== null && inicio < primeira) semana.anterior = true
    if (metaDe) semana.meta = metaDe(inicio)
    return semana
  })
}
