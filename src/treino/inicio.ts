/* A hora a que começaste o treino de hoje (a primeira série nova), só neste telemóvel. */

const PREFIXO = 'no-excuses:treino-inicio:'

type Memoria = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

export function lerInicio(memoria: Pick<Storage, 'getItem'>, data: string): number | null {
  try {
    const bruto = memoria.getItem(PREFIXO + data)
    const n = bruto === null ? Number.NaN : Number(bruto)
    return Number.isFinite(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

/** Marca o início do treino do dia, se ainda não estiver marcado. Apaga as marcas de outros dias. */
export function marcarInicio(memoria: Memoria, data: string, agora: number): void {
  try {
    const antigas: string[] = []
    for (let i = 0; i < memoria.length; i++) {
      const k = memoria.key(i)
      if (k?.startsWith(PREFIXO) && k !== PREFIXO + data) antigas.push(k)
    }
    for (const k of antigas) memoria.removeItem(k)
    if (memoria.getItem(PREFIXO + data) === null) memoria.setItem(PREFIXO + data, String(agora))
  } catch {
    // Sem memória: o resumo fica sem duração.
  }
}
