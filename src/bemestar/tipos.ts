/** O que a pessoa pode usar nas abas de bem-estar (sono, corpo, diário). */
export type Acesso = {
  /** Fim do teste grátis (instante ISO): 7 dias depois de criar a conta. */
  testeAte: string
  /** Enquanto for falso, ninguém é bloqueado (o pagamento ainda não existe). */
  paywallAtivo: boolean
  temAcesso: boolean
  /** A pessoa aceitou guardar dados de sono, peso e humor. */
  consentimento: boolean
}

export type RegistoSono = {
  /** O dia em que acordou (AAAA-MM-DD). */
  data: string
  /** HH:MM */
  deitou: string
  /** HH:MM */
  acordou: string
  minutos: number
  /** 1 a 5 */
  qualidade: number
}

export type NovoSono = { deitou: string; acordou: string; qualidade: number }

export type RegistoCorpo = { data: string; pesoKg: number; cinturaCm: number | null }
export type NovoCorpo = { pesoKg: number; cinturaCm: number | null }

export type RegistoDiario = { data: string; energia: number; humor: number; nota: string | null }
export type NovoDiario = { energia: number; humor: number; nota: string | null }

export type TipoBemEstar = 'sono' | 'corpo' | 'diario'
