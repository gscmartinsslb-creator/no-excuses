/** Amigos e desafios: os amigos só veem contagens de treinos (nunca pesos, comida, sono nem corpo). */

export type Amigo = {
  /** Identificador da amizade (não da pessoa). */
  id: string
  nome: string
  diasNaSemana: number
  diasNoMes: number
  /** Dias de treino por semana do plano da pessoa (null se ainda não tem plano). */
  metaSemanal: number | null
}

export type PedidoDeAmizade = { id: string; nome: string }

export type EstadoSocial =
  | { consentimento: false }
  | {
      consentimento: true
      codigo: string
      amigos: Amigo[]
      recebidos: PedidoDeAmizade[]
      enviados: PedidoDeAmizade[]
    }

export const RESPOSTAS_AO_PEDIDO = [
  'enviado',
  'amigos',
  'ja-enviado',
  'nao-encontrado',
  'limite-de-pedidos',
  'limite-de-amigos',
  'muitas-tentativas',
] as const
export type RespostaAoPedido = (typeof RESPOSTAS_AO_PEDIDO)[number]

export type MembroDoDesafio = { nome: string; eu: boolean; dias: number }

export type Desafio = {
  id: string
  nome: string
  /** AAAA-MM-DD */
  inicio: string
  fim: string
  /** Fui eu que o criei. */
  meu: boolean
  estado: 'convidado' | 'dentro'
  criador: string
  /** Só quem já entrou vê o ranking (do maior para o menor número de dias). */
  membros: MembroDoDesafio[]
}

export type NovoDesafio = { nome: string; inicio: string; fim: string; amigosIds: string[] }
