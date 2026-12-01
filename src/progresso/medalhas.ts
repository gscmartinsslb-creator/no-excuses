export type IdMedalha =
  | 'primeiro'
  | 'cinco'
  | 'dez'
  | 'vinte-e-cinco'
  | 'cinquenta'
  | 'semana-perfeita'
  | 'quatro-semanas'
  | 'oito-semanas'
  | 'doze-semanas'
  | 'recorde'
  | 'cinco-recordes'
  | 'dez-recordes'

export type Medalha = {
  id: IdMedalha
  nome: string
  descricao: string
  conquistada: boolean
  /** Quanto já tens e quanto é preciso (para mostrar "3 de 10"). `atual` nunca passa de `alvo`. */
  atual: number
  alvo: number
  unidade: 'treinos' | 'semanas' | 'recordes'
}

type Entrada = {
  treinos: number
  semanasCumpridas: number
  semanasSeguidas: number
  /** Quantos recordes de carga já bateste. null = não foi possível saber (as medalhas de recordes não se mostram). */
  recordes: number | null
}

function medalha(
  id: IdMedalha,
  nome: string,
  descricao: string,
  unidade: Medalha['unidade'],
  valor: number,
  alvo: number,
): Medalha {
  return { id, nome, descricao, unidade, alvo, atual: Math.min(valor, alvo), conquistada: valor >= alvo }
}

/** As medalhas calculam-se a partir dos treinos e das cargas; nunca se guardam. */
export function calcularMedalhas({ treinos, semanasCumpridas, semanasSeguidas, recordes }: Entrada): Medalha[] {
  const lista: Medalha[] = [
    medalha('primeiro', 'Primeiro treino', 'Registaste o teu primeiro treino.', 'treinos', treinos, 1),
    medalha('cinco', 'Cinco treinos', 'Cumpriste 5 treinos.', 'treinos', treinos, 5),
    medalha('dez', 'Dez treinos', 'Cumpriste 10 treinos.', 'treinos', treinos, 10),
    medalha('vinte-e-cinco', 'Vinte e cinco treinos', 'Cumpriste 25 treinos.', 'treinos', treinos, 25),
    medalha('cinquenta', 'Cinquenta treinos', 'Cumpriste 50 treinos.', 'treinos', treinos, 50),
    medalha('semana-perfeita', 'Semana perfeita', 'Cumpriste a meta de treinos de uma semana.', 'semanas', semanasCumpridas, 1),
    medalha('quatro-semanas', 'Quatro semanas seguidas', 'Cumpriste a meta 4 semanas seguidas.', 'semanas', semanasSeguidas, 4),
    medalha('oito-semanas', 'Oito semanas seguidas', 'Cumpriste a meta 8 semanas seguidas.', 'semanas', semanasSeguidas, 8),
    medalha('doze-semanas', 'Doze semanas seguidas', 'Cumpriste a meta 12 semanas seguidas.', 'semanas', semanasSeguidas, 12),
  ]
  if (recordes !== null) {
    lista.push(
      medalha('recorde', 'Novo recorde', 'Levantaste mais carga do que nunca num exercício.', 'recordes', recordes, 1),
      medalha('cinco-recordes', 'Cinco recordes', 'Bateste 5 recordes de carga.', 'recordes', recordes, 5),
      medalha('dez-recordes', 'Dez recordes', 'Bateste 10 recordes de carga.', 'recordes', recordes, 10),
    )
  }
  return lista
}
