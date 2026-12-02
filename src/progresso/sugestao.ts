import type { SerieRegistada } from './tipos'

/** Quanto sobe a carga quando se cumpre a meta: mais nos exercícios compostos, menos nos de isolamento. */
export const PASSO_COMPOSTO_KG = 2.5
export const PASSO_ISOLAMENTO_KG = 1

export type Sugestao = {
  /** subir = hoje tenta uma carga maior; manter = repete a carga e tenta mais repetições. */
  tipo: 'subir' | 'manter'
  pesoKg: number
  texto: string
}

type Meta = {
  /** Séries previstas no plano. */
  series: number
  repsMax: number
}

function kg(valor: number): string {
  return String(Math.round(valor * 100) / 100).replace('.', ',')
}

/**
 * Dupla progressão: quando fazes o máximo de repetições em TODAS as séries com a mesma carga, sobe a carga;
 * senão, repete a carga e tenta chegar ao máximo. Nunca manda baixar sozinha.
 * Só vale para exercícios com carga (sem carga, ou medidos em segundos, devolve null).
 * É uma regra simples, não um treinador: o aviso aparece sempre junto da sugestão.
 */
export function sugerirCarga(
  ultimasSeries: readonly SerieRegistada[],
  meta: Meta,
  composto: boolean,
  emSegundos: boolean,
): Sugestao | null {
  if (emSegundos || ultimasSeries.length === 0) return null
  const maior = Math.max(...ultimasSeries.map((s) => s.pesoKg))
  if (!(maior > 0)) return null

  const nessaCarga = ultimasSeries.filter((s) => s.pesoKg === maior)
  const cumpriuTudo = nessaCarga.length >= meta.series && nessaCarga.every((s) => s.reps >= meta.repsMax)

  if (cumpriuTudo) {
    const novo = Math.round((maior + (composto ? PASSO_COMPOSTO_KG : PASSO_ISOLAMENTO_KG)) * 100) / 100
    return {
      tipo: 'subir',
      pesoKg: novo,
      texto: `Fizeste ${meta.repsMax} repetições em todas as séries com ${kg(maior)} kg. Hoje tenta ${kg(novo)} kg.`,
    }
  }
  return {
    tipo: 'manter',
    pesoKg: maior,
    texto: `Mantém ${kg(maior)} kg e tenta chegar às ${meta.repsMax} repetições em todas as séries.`,
  }
}
