import { createContext, useContext } from 'react'
import type { Plano } from './tipos'

export const PlanoContext = createContext<Plano | null>(null)

/** O plano ativo da pessoa. Só existe depois de o questionário estar concluído. */
export function usePlano(): Plano {
  const plano = useContext(PlanoContext)
  if (!plano) {
    throw new Error('usePlano tem de ser usado dentro de <PlanoContext.Provider>')
  }
  return plano
}
