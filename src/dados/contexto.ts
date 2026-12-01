import { createContext, useContext } from 'react'
import type { Plano } from '../plano/tipos'
import type { PerfilResumo, RespostasOnboarding, Resultado } from './tipos'

/** Tudo o que o site pede à base de dados. Os testes substituem isto por uma versão falsa. */
export type Dados = {
  carregarPerfil: () => Promise<Resultado<PerfilResumo>>
  /** null = ainda não há plano (a pessoa não fez o questionário). */
  carregarPlanoAtivo: () => Promise<Resultado<Plano | null>>
  guardarOnboarding: (respostas: RespostasOnboarding, plano: Plano) => Promise<Resultado<null>>
}

export const DadosContext = createContext<Dados | null>(null)

export function useDados(): Dados {
  const valor = useContext(DadosContext)
  if (!valor) {
    throw new Error('useDados tem de ser usado dentro de <DadosContext.Provider>')
  }
  return valor
}
