import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react'
import { BASE_DEMO, XP_POR_TREINO } from '../data/demo'
import { progressoDeXp, type ProgressoNivel } from '../lib/niveis'

/**
 * Estado de DEMONSTRAÇÃO (Fase 1). Guarda só o que o utilizador faz;
 * streak, XP e nível calculam-se a partir disso (nunca se guardam).
 */
type Estado = {
  treinoFeito: boolean
  favoritos: readonly string[]
}

type Acao = { tipo: 'marcar' } | { tipo: 'desfazer' } | { tipo: 'favorito'; id: string }

function reduzir(estado: Estado, acao: Acao): Estado {
  switch (acao.tipo) {
    case 'marcar':
      return { ...estado, treinoFeito: true }
    case 'desfazer':
      return { ...estado, treinoFeito: false }
    case 'favorito':
      return {
        ...estado,
        favoritos: estado.favoritos.includes(acao.id)
          ? estado.favoritos.filter((f) => f !== acao.id)
          : [...estado.favoritos, acao.id],
      }
  }
}

type Demo = {
  treinoFeito: boolean
  streak: number
  xp: number
  progresso: ProgressoNivel
  treinosSemana: number
  metaSemana: number
  favoritos: readonly string[]
  marcarTreino: () => void
  desfazerTreino: () => void
  alternarFavorito: (id: string) => void
}

const DemoContext = createContext<Demo | null>(null)

export function DemoProvider({ children }: { children: ReactNode }) {
  const [estado, despachar] = useReducer(reduzir, { treinoFeito: false, favoritos: ['q2'] })

  const valor = useMemo<Demo>(() => {
    const extra = estado.treinoFeito ? 1 : 0
    const xp = BASE_DEMO.xp + extra * XP_POR_TREINO
    return {
      treinoFeito: estado.treinoFeito,
      streak: BASE_DEMO.streak + extra,
      xp,
      progresso: progressoDeXp(xp),
      treinosSemana: BASE_DEMO.treinosSemana + extra,
      metaSemana: BASE_DEMO.metaSemana,
      favoritos: estado.favoritos,
      marcarTreino: () => despachar({ tipo: 'marcar' }),
      desfazerTreino: () => despachar({ tipo: 'desfazer' }),
      alternarFavorito: (id) => despachar({ tipo: 'favorito', id }),
    }
  }, [estado])

  return <DemoContext.Provider value={valor}>{children}</DemoContext.Provider>
}

export function useDemo(): Demo {
  const valor = useContext(DemoContext)
  if (!valor) {
    throw new Error('useDemo tem de ser usado dentro de <DemoProvider>')
  }
  return valor
}
