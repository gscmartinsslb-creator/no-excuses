import { createContext, useContext } from 'react'
import type { Resultado } from '../dados/tipos'
import type { Resumo } from './resumo'
import type { PontoHistorico, SerieRegistada, TreinoRegistado } from './tipos'

export type Progresso = {
  /** Tudo o que se mostra sobre streak, meta, XP e medalhas (calculado a partir dos treinos). */
  resumo: Resumo
  /** A melhor carga de cada exercício em cada treino (de todos os exercícios). null = não foi possível carregar. */
  cargas: readonly PontoHistorico[] | null
  /** Os treinos registados (um por dia), para o calendário. */
  treinos: readonly TreinoRegistado[]
  /** As segundas-feiras das semanas pausadas. */
  pausas: readonly string[]
  /** Declara a semana em curso como pausa (o streak fica congelado). */
  pausarSemana: () => Promise<Resultado<null>>
  /** Cancela a pausa da semana em curso. */
  cancelarPausa: () => Promise<Resultado<null>>
  /** Volta a ler os treinos do servidor (depois de registar um dia anterior). */
  atualizar: () => Promise<void>
  /** O dia de hoje, AAAA-MM-DD (Lisboa). */
  hoje: string
  /** Há um pedido a decorrer (marcar ou desfazer o treino de hoje). */
  aGravar: boolean
  /** A última falha ao marcar ou desfazer, em português. */
  erroAcao: string | null
  marcarHoje: (nomeDia: string | null) => Promise<void>
  /** Só desfaz se o treino de hoje ainda não tiver séries. */
  desfazerHoje: () => Promise<void>
  registarSerie: (nomeDia: string | null, serie: SerieRegistada) => Promise<Resultado<null>>
  apagarSerie: (exercicioKey: string, numero: number) => Promise<Resultado<null>>
}

export const ProgressoContext = createContext<Progresso | null>(null)

export function useProgresso(): Progresso {
  const valor = useContext(ProgressoContext)
  if (!valor) {
    throw new Error('useProgresso tem de ser usado dentro de <ProgressoProvider>')
  }
  return valor
}
