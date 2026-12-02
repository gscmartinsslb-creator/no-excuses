/* Preferências do treino em curso, guardadas só neste telemóvel. */

export type PreferenciasTreino = {
  /** Começar o descanso sozinho quando guardas uma série. */
  descansoAutomatico: boolean
  som: boolean
  vibracao: boolean
  /** Manter o ecrã ligado enquanto estás no ecrã Treino. */
  ecraLigado: boolean
}

export const PREFERENCIAS_POR_OMISSAO: PreferenciasTreino = {
  descansoAutomatico: true,
  som: true,
  vibracao: true,
  ecraLigado: true,
}

const CHAVE = 'no-excuses:preferencias-treino'

type Memoria = Pick<Storage, 'getItem' | 'setItem'>

export function lerPreferencias(memoria: Memoria = localStorage): PreferenciasTreino {
  try {
    const bruto = memoria.getItem(CHAVE)
    if (!bruto) return PREFERENCIAS_POR_OMISSAO
    const v: unknown = JSON.parse(bruto)
    if (typeof v !== 'object' || v === null) return PREFERENCIAS_POR_OMISSAO
    const o = v as Record<string, unknown>
    const bool = (nome: keyof PreferenciasTreino): boolean => {
      const valor = o[nome]
      return typeof valor === 'boolean' ? valor : PREFERENCIAS_POR_OMISSAO[nome]
    }
    return {
      descansoAutomatico: bool('descansoAutomatico'),
      som: bool('som'),
      vibracao: bool('vibracao'),
      ecraLigado: bool('ecraLigado'),
    }
  } catch {
    return PREFERENCIAS_POR_OMISSAO
  }
}

export function guardarPreferencias(p: PreferenciasTreino, memoria: Memoria = localStorage): void {
  try {
    memoria.setItem(CHAVE, JSON.stringify(p))
  } catch {
    // Sem memória: a mudança vale só até recarregares.
  }
}
