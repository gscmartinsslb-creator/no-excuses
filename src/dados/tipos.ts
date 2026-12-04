import type { RespostasPlano } from '../plano/tipos'

export const SEXOS = ['masculino', 'feminino'] as const
export type Sexo = (typeof SEXOS)[number]

/** Dados do corpo: opcionais e só guardados com consentimento explícito. */
export type DadosCorpo = {
  idade: number
  alturaCm: number
  pesoKg: number
  sexo: Sexo
}

/** Tudo o que o questionário inicial recolhe. */
export type RespostasOnboarding = RespostasPlano & { corpo: DadosCorpo | null }

/** O que ficou guardado do questionário (o perfil não guarda os dias da semana; vêm do plano). */
export type RespostasGuardadas = Omit<RespostasPlano, 'diasSemana'> & { corpo: DadosCorpo | null }

export type PerfilResumo = {
  nome: string | null
  onboardingConcluido: boolean
  /** Dia em que a conta foi criada (AAAA-MM-DD, Lisboa): marca o arranque do streak. */
  inicio: string
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }
