export const REFEICOES = ['pequeno-almoco', 'almoco', 'lanche', 'jantar', 'outros'] as const
export type Refeicao = (typeof REFEICOES)[number]

export const NOMES_DAS_REFEICOES: Readonly<Record<Refeicao, string>> = {
  'pequeno-almoco': 'Pequeno-almoço',
  almoco: 'Almoço',
  lanche: 'Lanche',
  jantar: 'Jantar',
  outros: 'Outros',
}

/** Um alimento registado numa refeição (os valores são os do total comido, não por 100 g). */
export type AlimentoRegistado = {
  id: string
  /** AAAA-MM-DD */
  data: string
  refeicao: Refeicao
  nome: string
  gramas: number | null
  calorias: number
  proteinaG: number
}

/** Um alimento a registar (ainda sem identificador). */
export type NovoAlimento = Omit<AlimentoRegistado, 'id' | 'data'>

export type MetasDiarias = { calorias: number; proteinaG: number }

/** O que se sabe de uma pessoa para calcular as metas (o corpo é opcional no questionário). */
export type BaseDasMetas = {
  objetivo: 'musculo' | 'perder-gordura' | 'forca' | 'saude' | null
  corpo: { idade: number; alturaCm: number; pesoKg: number; sexo: 'masculino' | 'feminino' } | null
}
