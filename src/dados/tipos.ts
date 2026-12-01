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

export type PerfilResumo = {
  nome: string | null
  onboardingConcluido: boolean
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }
