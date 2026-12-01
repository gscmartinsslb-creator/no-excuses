import { lerNumero } from '../lib/numeros'

export type ResultadoSerie = { ok: true; reps: number; pesoKg: number } | { ok: false; erro: string }

/**
 * Valida o que a pessoa escreveu numa série.
 * `pesoOpcional`: exercícios só com o peso do corpo ou medidos em segundos podem ficar sem carga (conta como 0).
 */
export function validarSerie(kg: string, reps: string, pesoOpcional: boolean, emSegundos = false): ResultadoSerie {
  // "as repetições" / "os segundos": o artigo muda com a unidade.
  const [escreve, sujeito] = emSegundos ? ['os segundos', 'Os segundos'] : ['as repetições', 'As repetições']
  const nReps = lerNumero(reps)
  if (reps.trim() === '') return { ok: false, erro: `Escreve ${escreve}.` }
  if (!Number.isInteger(nReps) || nReps < 1 || nReps > 1000) {
    return { ok: false, erro: `${sujeito} têm de ser um número inteiro entre 1 e 1000.` }
  }

  if (kg.trim() === '') {
    return pesoOpcional
      ? { ok: true, reps: nReps, pesoKg: 0 }
      : { ok: false, erro: 'Escreve a carga em kg (usa 0 se for só o peso do corpo).' }
  }
  const nKg = lerNumero(kg)
  if (Number.isNaN(nKg) || nKg < 0 || nKg > 1000) {
    return { ok: false, erro: 'A carga tem de ser um número entre 0 e 1000 kg.' }
  }
  return { ok: true, reps: nReps, pesoKg: Math.round(nKg * 100) / 100 }
}
