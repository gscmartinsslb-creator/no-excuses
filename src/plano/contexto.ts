import { createContext, useContext } from 'react'
import type { Resultado } from '../dados/tipos'
import type { NovoExercicioProprio, Plano } from './tipos'

export const PlanoContext = createContext<Plano | null>(null)

/** O plano ativo da pessoa. Só existe depois de o questionário estar concluído. */
export function usePlano(): Plano {
  const plano = useContext(PlanoContext)
  if (!plano) {
    throw new Error('usePlano tem de ser usado dentro de <PlanoContext.Provider>')
  }
  return plano
}

/** O que se pode fazer ao plano (cada ação guarda na base de dados e atualiza o plano mostrado). */
export type PlanoAcoes = {
  adicionarExercicioProprio: (diaId: string, exercicio: NovoExercicioProprio) => Promise<Resultado<null>>
  removerExercicioProprio: (exercicioDoPlanoId: string) => Promise<Resultado<null>>
}

export const PlanoAcoesContext = createContext<PlanoAcoes | null>(null)

/** As ações do plano, ou null se não estiverem disponíveis (os botões que dependem delas escondem-se). */
export function usePlanoAcoes(): PlanoAcoes | null {
  return useContext(PlanoAcoesContext)
}
