import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/contexto'
import { useDados } from '../dados/contexto'
import type { Resultado } from '../dados/tipos'
import { ProgressoContext, type Progresso } from './contexto'
import { calcularResumo } from './resumo'
import type { PontoHistorico, SerieRegistada, TreinoRegistado } from './tipos'
import type { MetaDoPlano } from './streak'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  // `cargas` null = não foi possível carregar o histórico de cargas (o resto da app funciona na mesma).
  | { tipo: 'pronto'; treinos: TreinoRegistado[]; cargas: PontoHistorico[] | null; pausas: string[]; metas: MetaDoPlano[] }

/** Espera um pouco antes de voltar a pedir o resumo, para juntar várias séries guardadas seguidas. */
const ATRASO_DA_RECARGA_MS = 600

type Props = {
  /** Hoje, AAAA-MM-DD (Lisboa). */
  hoje: string
  /** Meta de treinos por semana (os dias do plano). */
  meta: number
  /** Dia de arranque (a semana de arranque não perde o streak). */
  inicio: string
  children: ReactNode
}

/**
 * Carrega os treinos registados e dá ao resto da app o resumo (streak, meta, XP, medalhas)
 * e as ações para marcar treinos e registar séries.
 */
export function ProgressoProvider({ hoje, meta, inicio, children }: Props) {
  const dados = useDados()
  const { sair } = useAuth()
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [aGravar, setAGravar] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const emCurso = useRef(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const ativo = useRef(true)

  const recarregar = useCallback(async () => {
    const [r, c, p, m] = await Promise.all([
      dados.carregarTreinos(),
      dados.carregarHistoricoDeCargas(),
      dados.carregarPausas(),
      dados.carregarMetasDoPlano(),
    ])
    if (!ativo.current) return
    // Se falhar ao atualizar, mantém o que já se mostra (não deita a app abaixo por causa de um pedido).
    if (r.ok) {
      setEstado((e) => ({
        tipo: 'pronto',
        treinos: r.valor,
        cargas: c.ok ? c.valor : e.tipo === 'pronto' ? e.cargas : null,
        pausas: p.ok ? p.valor : e.tipo === 'pronto' ? e.pausas : [],
        metas: m.ok ? m.valor : e.tipo === 'pronto' ? e.metas : [],
      }))
    }
  }, [dados])

  const agendarRecarga = useCallback(() => {
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => void recarregar(), ATRASO_DA_RECARGA_MS)
  }, [recarregar])

  useEffect(() => {
    ativo.current = true
    let cancelado = false
    setEstado({ tipo: 'a-carregar' })
    void Promise.all([
      dados.carregarTreinos(),
      dados.carregarHistoricoDeCargas(),
      dados.carregarPausas(),
      dados.carregarMetasDoPlano(),
    ]).then(
      ([r, c, p, m]) => {
        if (cancelado) return
        setEstado(
          r.ok
            ? {
                tipo: 'pronto',
                treinos: r.valor,
                cargas: c.ok ? c.valor : null,
                pausas: p.ok ? p.valor : [],
                // Se o histórico de planos falhar, a meta atual vale para todas as semanas (como antes).
                metas: m.ok ? m.valor : [],
              }
            : { tipo: 'erro', erro: r.erro },
        )
      },
    )
    return () => {
      cancelado = true
      ativo.current = false
      clearTimeout(temporizador.current)
    }
  }, [dados, tentativa])

  const treinos = estado.tipo === 'pronto' ? estado.treinos : null
  const cargas = estado.tipo === 'pronto' ? estado.cargas : null
  const pausas = estado.tipo === 'pronto' ? estado.pausas : null
  const metas = estado.tipo === 'pronto' ? estado.metas : null

  const resumo = useMemo(
    () => (treinos ? calcularResumo(treinos, meta, hoje, inicio, cargas, pausas ?? [], metas ?? []) : null),
    [treinos, meta, hoje, inicio, cargas, pausas, metas],
  )

  const marcarHoje = useCallback(
    async (nomeDia: string | null) => {
      if (emCurso.current) return // evita toques repetidos
      emCurso.current = true
      setAGravar(true)
      setErroAcao(null)
      // Mostra já o treino marcado; se o servidor recusar, repõe-se o que estava.
      setEstado((e) =>
        e.tipo === 'pronto' && !e.treinos.some((t) => t.data === hoje)
          ? { ...e, treinos: [...e.treinos, { data: hoje, planoDia: nomeDia, exercicios: 0, series: 0 }] }
          : e,
      )
      const r = await dados.marcarTreino(hoje, nomeDia)
      if (!r.ok) {
        setErroAcao(r.erro)
        await recarregar()
      }
      emCurso.current = false
      if (ativo.current) setAGravar(false)
    },
    [dados, hoje, recarregar],
  )

  const desfazerHoje = useCallback(async () => {
    if (emCurso.current) return
    emCurso.current = true
    setAGravar(true)
    setErroAcao(null)
    setEstado((e) =>
      e.tipo === 'pronto' ? { ...e, treinos: e.treinos.filter((t) => !(t.data === hoje && t.series === 0)) } : e,
    )
    const r = await dados.desfazerTreino(hoje)
    if (!r.ok) setErroAcao(r.erro)
    // Quer tenha falhado, quer o servidor tenha recusado (já tinha séries), volta a ler a verdade.
    if (!r.ok || !r.valor) await recarregar()
    emCurso.current = false
    if (ativo.current) setAGravar(false)
  }, [dados, hoje, recarregar])

  const registarSerie = useCallback(
    async (nomeDia: string | null, serie: SerieRegistada): Promise<Resultado<null>> => {
      const r = await dados.registarSerie(hoje, nomeDia, serie)
      if (r.ok && ativo.current) {
        // O treino de hoje passa logo a existir (o streak e a meta atualizam sem esperar).
        setEstado((e) =>
          e.tipo === 'pronto' && !e.treinos.some((t) => t.data === hoje)
            ? { ...e, treinos: [...e.treinos, { data: hoje, planoDia: nomeDia, exercicios: 1, series: 1 }] }
            : e,
        )
        agendarRecarga()
      }
      return r
    },
    [dados, hoje, agendarRecarga],
  )

  const apagarSerie = useCallback(
    async (exercicioKey: string, numero: number): Promise<Resultado<null>> => {
      const r = await dados.apagarSerie(hoje, exercicioKey, numero)
      if (r.ok) agendarRecarga()
      return r
    },
    [dados, hoje, agendarRecarga],
  )

  const pausarSemana = useCallback(async (): Promise<Resultado<null>> => {
    const r = await dados.declararPausa()
    if (r.ok) await recarregar()
    return r
  }, [dados, recarregar])

  const cancelarPausa = useCallback(async (): Promise<Resultado<null>> => {
    const r = await dados.cancelarPausa()
    if (!r.ok) return r
    await recarregar()
    return { ok: true, valor: null }
  }, [dados, recarregar])

  const valor = useMemo<Progresso | null>(
    () =>
      resumo
        ? { resumo, cargas, treinos: treinos ?? [], pausas: pausas ?? [], pausarSemana, cancelarPausa, atualizar: recarregar, hoje, aGravar, erroAcao, marcarHoje, desfazerHoje, registarSerie, apagarSerie }
        : null,
    [resumo, cargas, treinos, pausas, pausarSemana, cancelarPausa, recarregar, hoje, aGravar, erroAcao, marcarHoje, desfazerHoje, registarSerie, apagarSerie],
  )

  if (estado.tipo === 'a-carregar' || !valor) {
    if (estado.tipo === 'erro') {
      return (
        <div className="app">
          <main className="auth-main">
            <h1 className="page-title">Não foi possível carregar os teus treinos</h1>
            <p className="alert alert--error" role="alert">
              {estado.erro}
            </p>
            <button type="button" className="cta" onClick={() => setTentativa((n) => n + 1)}>
              Tentar outra vez
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => void sair()}>
              Terminar sessão
            </button>
          </main>
        </div>
      )
    }
    return (
      <div className="app splash" role="status">
        A carregar os teus treinos…
      </div>
    )
  }

  return <ProgressoContext.Provider value={valor}>{children}</ProgressoContext.Provider>
}
