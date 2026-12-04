import { normalizar } from '../lib/normalizar'
import type { AlimentoRegistado } from './tipos'

/** Um alimento já registado, para repetir com um toque (com a última quantidade usada). */
export type AlimentoRecente = { nome: string; gramas: number | null; calorias: number; proteinaG: number }

/**
 * Os alimentos diferentes registados há pouco, do mais recente para o mais antigo.
 * `registos` já vem do mais recente para o mais antigo; o mesmo nome (sem maiúsculas, acentos nem espaços a mais) conta uma vez.
 */
export function alimentosRecentes(registos: readonly AlimentoRegistado[], max = 8): AlimentoRecente[] {
  const vistos = new Set<string>()
  const recentes: AlimentoRecente[] = []
  for (const r of registos) {
    const chave = normalizar(r.nome).trim().replace(/\s+/g, ' ')
    if (chave === '' || vistos.has(chave)) continue
    vistos.add(chave)
    recentes.push({ nome: r.nome.trim(), gramas: r.gramas, calorias: r.calorias, proteinaG: r.proteinaG })
    if (recentes.length >= max) break
  }
  return recentes
}
