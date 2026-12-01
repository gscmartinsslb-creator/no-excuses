import { diasEntre } from '../lib/datas'
import type { Frase } from '../data/frases'

/** Um dia qualquer de referência: a frase do dia é o número de dias desde aqui, módulo o total de frases. */
const REFERENCIA = '2026-01-01'

/**
 * Escolhe a frase do dia: a mesma durante todo o dia (em Lisboa) e para toda a gente,
 * e muda à meia-noite. Anda uma frase por dia, por ordem, sem repetir até acabarem todas.
 */
export function fraseDoDia(dataIso: string, frases: readonly Frase[]): Frase {
  if (frases.length === 0) throw new Error('Não há frases.')
  const dias = diasEntre(REFERENCIA, dataIso)
  const indice = ((dias % frases.length) + frases.length) % frases.length // também certo para datas anteriores
  return frases[indice] as Frase
}

/** Uma frase diferente da atual, à sorte. Com uma só frase, devolve a mesma. */
export function outraFrase(frases: readonly Frase[], atualId: string, aleatorio: () => number = Math.random): Frase {
  const outras = frases.filter((f) => f.id !== atualId)
  if (outras.length === 0) return frases[0] as Frase
  const indice = Math.min(outras.length - 1, Math.floor(aleatorio() * outras.length))
  return outras[indice] as Frase
}
