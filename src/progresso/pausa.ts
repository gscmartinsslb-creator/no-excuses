import { segundaDaSemana, somarDias } from '../lib/datas'

/** Mínimo de semanas entre duas pausas (a regra é igual na base de dados). */
export const SEMANAS_ENTRE_PAUSAS = 8

export type EstadoDaPausa =
  | { tipo: 'em-pausa' }
  | { tipo: 'disponivel' }
  /** Já pausaste há pouco: `podesEm` é a segunda-feira a partir da qual voltas a poder. */
  | { tipo: 'indisponivel'; podesEm: string }

/** Se a semana em curso está em pausa, se se pode pausar, ou quando se volta a poder. */
export function estadoDaPausa(pausas: readonly string[], hoje: string): EstadoDaPausa {
  const semana = segundaDaSemana(hoje)
  const segundas = pausas.map((p) => segundaDaSemana(p))
  if (segundas.includes(semana)) return { tipo: 'em-pausa' }
  const ultima = segundas.filter((p) => p < semana).sort().pop()
  if (ultima !== undefined) {
    const podesEm = somarDias(ultima, 7 * SEMANAS_ENTRE_PAUSAS)
    if (podesEm > semana) return { tipo: 'indisponivel', podesEm }
  }
  return { tipo: 'disponivel' }
}
