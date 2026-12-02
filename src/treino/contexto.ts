import { createContext, useContext } from 'react'
import type { Descanso } from './descanso'

export type EstadoDescanso = {
  descanso: Descanso | null
  /** Segundos que faltam (0 quando não há descanso). */
  restante: number
  /** O descanso acabou há instantes (mostra "Descanso terminado"). */
  terminou: boolean
  iniciar: (segundos: number) => void
  ajustar: (deltaSeg: number) => void
  saltar: () => void
}

/** Sem provider (ex.: um teste de um ecrã isolado) o descanso simplesmente não faz nada. */
const SEM_DESCANSO: EstadoDescanso = {
  descanso: null,
  restante: 0,
  terminou: false,
  iniciar: () => {},
  ajustar: () => {},
  saltar: () => {},
}

export const DescansoContext = createContext<EstadoDescanso>(SEM_DESCANSO)

export function useDescanso(): EstadoDescanso {
  return useContext(DescansoContext)
}
