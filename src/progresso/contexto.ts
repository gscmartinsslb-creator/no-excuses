import { createContext, useContext } from 'react'
import type { Resultado } from '../dados/tipos'
import type { Resumo } from './resumo'
import type { SerieRegistada } from './tipos'

export type Progresso = {
  /** Tudo o que se mostra sobre streak, meta, XP e medalhas (calculado a partir dos treinos). */
  resumo: Resumo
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
