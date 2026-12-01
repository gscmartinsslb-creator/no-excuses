import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/contexto'
import { comCache, limparCache, type Armazem } from './comCache'
import { DadosContext, type Dados } from './contexto'

/** true = a app está a mostrar dados guardados no telemóvel (sem ligação). */
const SemLigacaoContext = createContext(false)
export const useSemLigacao = () => useContext(SemLigacaoContext)

type Props = {
  base: Dados
  /** Só para os testes. */
  armazem?: Armazem
  children: ReactNode
}

/** Dá à app os dados do servidor com cache de leitura por pessoa; limpa a cache quando a sessão termina. */
export function DadosComCache({ base, armazem = window.localStorage, children }: Props) {
  const { estado } = useAuth()
  const [offline, setOffline] = useState(false)
  const utilizador = estado.tipo === 'autenticado' ? estado.email : null
  const semSessao = estado.tipo === 'sem-sessao'

  useEffect(() => {
    if (!semSessao) return
    limparCache(armazem)
    setOffline(false)
  }, [semSessao, armazem])

  const dados = useMemo(
    () => (utilizador ? comCache(base, { armazem, utilizador, aoMudarLigacao: setOffline }) : base),
    [base, armazem, utilizador],
  )

  return (
    <SemLigacaoContext.Provider value={offline}>
      <DadosContext.Provider value={dados}>{children}</DadosContext.Provider>
    </SemLigacaoContext.Provider>
  )
}
