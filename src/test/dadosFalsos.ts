import { vi } from 'vitest'
import type { Dados } from '../dados/contexto'
import type { PontoHistorico, SerieRegistada, TreinoRegistado } from '../progresso/tipos'
import { PLANO_DE_TESTE } from './planoDeTeste'

/** O que a base de dados falsa já tem guardado no início do teste. */
export type BaseFalsa = {
  /** Dia de arranque da conta (a semana de arranque está protegida). */
  inicio?: string
  treinos?: TreinoRegistado[]
  series?: Array<SerieRegistada & { data: string }>
  historico?: PontoHistorico[]
}

/**
 * Base de dados de mentira para os testes, mas COM MEMÓRIA: o que se guarda volta a ser lido,
 * como na verdadeira. Por defeito, uma conta com o questionário feito e sem treinos.
 * O primeiro argumento substitui funções soltas (para simular falhas); o segundo define o que já existe.
 */
export function dadosFalsos(parcial: Partial<Dados> = {}, base: BaseFalsa = {}): Dados {
  const treinos: TreinoRegistado[] = (base.treinos ?? []).map((t) => ({ ...t }))
  const series = [...(base.series ?? [])]
  const historico = [...(base.historico ?? [])]

  /** Atualiza as contagens de um dia a partir das séries guardadas. */
  function recontar(data: string, nomeDia: string | null) {
    const doDia = series.filter((s) => s.data === data)
    let treino = treinos.find((t) => t.data === data)
    if (!treino) {
      treino = { data, planoDia: nomeDia, exercicios: 0, series: 0 }
      treinos.push(treino)
    }
    treino.series = doDia.length
    treino.exercicios = new Set(doDia.map((s) => s.exercicioKey)).size
  }

  const padrao: Dados = {
    carregarPerfil: vi.fn<Dados['carregarPerfil']>(async () => ({
      ok: true,
      valor: { nome: 'Guilherme', onboardingConcluido: true, inicio: base.inicio ?? '2026-11-30' },
    })),
    carregarPlanoAtivo: vi.fn<Dados['carregarPlanoAtivo']>(async () => ({ ok: true, valor: PLANO_DE_TESTE })),
    guardarOnboarding: vi.fn<Dados['guardarOnboarding']>(async () => ({ ok: true, valor: null })),

    carregarTreinos: vi.fn<Dados['carregarTreinos']>(async () => ({
      ok: true,
      valor: treinos.map((t) => ({ ...t })),
    })),
    marcarTreino: vi.fn<Dados['marcarTreino']>(async (data, nomeDia) => {
      if (!treinos.some((t) => t.data === data)) {
        treinos.push({ data, planoDia: nomeDia, exercicios: 0, series: 0 })
      }
      return { ok: true, valor: null }
    }),
    desfazerTreino: vi.fn<Dados['desfazerTreino']>(async (data) => {
      const indice = treinos.findIndex((t) => t.data === data)
      const treino = treinos[indice]
      const temSeries = series.some((s) => s.data === data) || (treino?.series ?? 0) > 0
      if (!treino || temSeries) return { ok: true, valor: false }
      treinos.splice(indice, 1)
      return { ok: true, valor: true }
    }),
    registarSerie: vi.fn<Dados['registarSerie']>(async (data, nomeDia, serie) => {
      const existente = series.findIndex(
        (s) => s.data === data && s.exercicioKey === serie.exercicioKey && s.numero === serie.numero,
      )
      if (existente >= 0) series[existente] = { ...serie, data }
      else series.push({ ...serie, data })
      recontar(data, nomeDia)
      return { ok: true, valor: null }
    }),
    apagarSerie: vi.fn<Dados['apagarSerie']>(async (data, exercicioKey, numero) => {
      const indice = series.findIndex(
        (s) => s.data === data && s.exercicioKey === exercicioKey && s.numero === numero,
      )
      if (indice >= 0) {
        series.splice(indice, 1)
        recontar(data, null)
      }
      return { ok: true, valor: null }
    }),
    carregarSeriesDoDia: vi.fn<Dados['carregarSeriesDoDia']>(async (data) => ({
      ok: true,
      valor: series
        .filter((s) => s.data === data)
        .map(({ exercicioKey, numero, reps, pesoKg }) => ({ exercicioKey, numero, reps, pesoKg })),
    })),
    carregarHistorico: vi.fn<Dados['carregarHistorico']>(async (chaves) => ({
      ok: true,
      valor: historico.filter((p) => chaves.includes(p.exercicioKey)).sort((a, b) => a.data.localeCompare(b.data)),
    })),
  }

  return { ...padrao, ...parcial }
}
