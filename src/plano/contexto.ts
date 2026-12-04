import { createContext, useContext } from 'react'
import type { Resultado } from '../dados/tipos'
import type { NovoExercicioProprio, ParametrosExercicio, Plano } from './tipos'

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
  adicionarExercicioDaBiblioteca: (diaId: string, exercicioKey: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  atualizarExercicioDoPlano: (exercicioDoPlanoId: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  trocarExercicioDoPlano: (exercicioDoPlanoId: string, novaChave: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  reordenarExerciciosDoDia: (diaId: string, idsPelaOrdemNova: readonly string[]) => Promise<Resultado<null>>
  /** Tira qualquer exercício do plano (o histórico fica). */
  removerExercicioDoPlano: (exercicioDoPlanoId: string) => Promise<Resultado<null>>
  /** Volta a ler o plano ativo (depois de «Mudar o meu plano» gravar um plano novo), sem fechar a app. */
  recarregarPlano: () => Promise<Resultado<null>>
}

export const PlanoAcoesContext = createContext<PlanoAcoes | null>(null)

/** As ações do plano, ou null se não estiverem disponíveis (os botões que dependem delas escondem-se). */
export function usePlanoAcoes(): PlanoAcoes | null {
  return useContext(PlanoAcoesContext)
}
