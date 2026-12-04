import { vi } from 'vitest'
import { minutosDeSono } from '../bemestar/logica'
import type { Acesso, RegistoCorpo, RegistoDiario, RegistoSono } from '../bemestar/tipos'
import type { Amigo, Desafio, PedidoDeAmizade } from '../amigos/tipos'
import type { Dados } from '../dados/contexto'
import { DEITAR_POR_OMISSAO, type ConfigDeitar, type ConfigLembretes, type SubscricaoPush } from '../lembretes/tipos'
import type { AlimentoRegistado, BaseDasMetas, MetasDiarias } from '../nutricao/tipos'
import type { ExercicioProprio, Plano } from '../plano/tipos'
import type { RespostasGuardadas } from '../dados/tipos'
import { dataIsoLisboa, segundaDaSemana, somarDias } from '../lib/datas'
import { exercicioPorKey } from '../plano/biblioteca'
import type { PontoHistorico, SerieRegistada, SeriesDoMusculo, TreinoRegistado, UltimaNota } from '../progresso/tipos'
import { PLANO_DE_TESTE } from './planoDeTeste'

/** O que a base de dados falsa já tem guardado no início do teste. */
export type BaseFalsa = {
  /** Dia de arranque da conta (a semana de arranque está protegida). */
  inicio?: string
  /** false = a conta ainda não fez o questionário (passa a true quando o guardar). */
  onboardingConcluido?: boolean
  /** Respostas guardadas do questionário (para «Mudar o meu plano»). */
  respostas?: RespostasGuardadas | null
  plano?: Plano
  treinos?: TreinoRegistado[]
  series?: Array<SerieRegistada & { data: string }>
  historico?: PontoHistorico[]
  /** Notas por exercício e dia (começam vazias). */
  notas?: Array<{ data: string; exercicioKey: string; texto: string }>
  /** Segundas-feiras das semanas pausadas (começam vazias). */
  pausas?: string[]
  /** Histórico de planos (meta de cada semana); por defeito vazio (a meta atual vale para todas as semanas). */
  metasDoPlano?: Array<{ desde: string; dias: number }>
  /** O "hoje" do servidor para as pausas (por defeito, o dia real). */
  hoje?: string
  /** Identificadores das frases favoritas (as mais recentes primeiro). */
  favoritos?: string[]
  /** As metas de nutrição já definidas (por defeito, nenhuma). */
  metas?: MetasDiarias | null
  /** O objetivo e o corpo da pessoa (por defeito, objetivo "músculo" e sem dados do corpo). */
  baseDasMetas?: BaseDasMetas
  comida?: AlimentoRegistado[]
  /** As definições dos lembretes (por defeito, ainda não escolheu). */
  lembretes?: ConfigLembretes | null
  /** O lembrete de ir dormir (por defeito, desligado às 23:00). */
  deitar?: Partial<ConfigDeitar>
  /** O teste grátis e o consentimento (por defeito: teste a meio, sem bloqueio, sem consentimento). */
  acesso?: Partial<Acesso>
  sono?: RegistoSono[]
  corpo?: RegistoCorpo[]
  diario?: RegistoDiario[]
  /** Amigos e desafios (por defeito: sem consentimento). */
  social?: {
    consentimento?: boolean
    codigo?: string
    amigos?: Amigo[]
    recebidos?: PedidoDeAmizade[]
    enviados?: PedidoDeAmizade[]
    desafios?: Desafio[]
    /** Códigos de outras pessoas que "existem" (código -> nome). */
    codigosConhecidos?: Record<string, string>
  }
}

const ACESSO_POR_OMISSAO: Acesso = {
  testeAte: '2099-01-01T00:00:00Z',
  paywallAtivo: false,
  temAcesso: true,
  consentimento: false,
}

function maisRecentesPrimeiro<T extends { data: string }>(registos: readonly T[]): T[] {
  return [...registos].sort((a, b) => b.data.localeCompare(a.data)).map((r) => ({ ...r }))
}

/** Dá identificadores a um plano acabado de gerar, como a base de dados faria ao guardá-lo. */
function comIdentificadores(plano: Plano): Plano {
  return {
    ...plano,
    dias: plano.dias.map((d, i) => ({
      ...d,
      id: d.id ?? `dia-${i + 1}`,
      exercicios: d.exercicios.map((e, j) => ({ ...e, id: e.id ?? `ex-${i + 1}-${j + 1}` })),
    })),
  }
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
  let notas = [...(base.notas ?? [])]
  let pausas = [...(base.pausas ?? [])]
  let favoritos = [...(base.favoritos ?? [])]
  let metas: MetasDiarias | null = base.metas ?? null
  let comida = [...(base.comida ?? [])]
  let lembretes: ConfigLembretes | null = base.lembretes ?? null
  let deitar: ConfigDeitar = { ...DEITAR_POR_OMISSAO, ...base.deitar }
  const subscricoes = new Map<string, SubscricaoPush>()
  let onboardingConcluido = base.onboardingConcluido ?? true
  let plano: Plano = structuredClone(base.plano ?? PLANO_DE_TESTE)
  let contador = 0
  let acesso: Acesso = { ...ACESSO_POR_OMISSAO, ...base.acesso }
  let sono = [...(base.sono ?? [])]
  let corpo = [...(base.corpo ?? [])]
  let diario = [...(base.diario ?? [])]
  let social = {
    consentimento: base.social?.consentimento ?? false,
    codigo: base.social?.codigo ?? 'ABCD2345',
    amigos: [...(base.social?.amigos ?? [])],
    recebidos: [...(base.social?.recebidos ?? [])],
    enviados: [...(base.social?.enviados ?? [])],
    desafios: [...(base.social?.desafios ?? [])],
  }
  const codigosConhecidos = base.social?.codigosConhecidos ?? {}

  /** O mesmo que o servidor faz antes de guardar sono, corpo ou diário. */
  function recusaDeEscrita(): { ok: false; erro: string } | null {
    if (!acesso.temAcesso) return { ok: false, erro: 'O teste grátis terminou' }
    if (!acesso.consentimento) return { ok: false, erro: 'Falta o consentimento para guardar dados de bem-estar' }
    return null
  }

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
      valor: { nome: 'Guilherme', onboardingConcluido, inicio: base.inicio ?? '2026-11-30' },
    })),
    enviarSugestao: vi.fn<Dados['enviarSugestao']>(async () => ({ ok: true, valor: null })),
    carregarRespostas: vi.fn<Dados['carregarRespostas']>(async () => ({
      ok: true,
      valor:
        base.respostas === undefined
          ? { objetivo: 'musculo', nivel: 'intermedio', diasPorSemana: 2, equipamento: 'ginasio', duracaoMin: 60, corpo: null }
          : base.respostas,
    })),
    carregarPlanoAtivo: vi.fn<Dados['carregarPlanoAtivo']>(async () => ({ ok: true, valor: structuredClone(plano) })),
    guardarOnboarding: vi.fn<Dados['guardarOnboarding']>(async (_respostas, novo) => {
      plano = comIdentificadores(structuredClone(novo))
      onboardingConcluido = true
      return { ok: true, valor: null }
    }),

    adicionarExercicioProprio: vi.fn<Dados['adicionarExercicioProprio']>(async (diaId, exercicio) => {
      const dia = plano.dias.find((d) => d.id === diaId)
      if (!dia) return { ok: false, erro: 'Dia de treino inválido' }
      if (dia.exercicios.length >= 12) return { ok: false, erro: 'Este dia já tem o máximo de 12 exercícios' }
      contador += 1
      const chave = `u:fake-${contador}`
      const proprio: ExercicioProprio = {
        nome: exercicio.nome,
        grupo: exercicio.grupo,
        tempo: exercicio.tempo,
      }
      plano = {
        ...plano,
        proprios: { ...plano.proprios, [chave]: proprio },
        dias: plano.dias.map((d) =>
          d.id === diaId
            ? {
                ...d,
                exercicios: [
                  ...d.exercicios,
                  {
                    id: `pe-${contador}`,
                    exercicioKey: chave,
                    series: exercicio.series,
                    repsMin: exercicio.repsMin,
                    repsMax: exercicio.repsMax,
                    descansoSeg: exercicio.descansoSeg,
                  },
                ],
              }
            : d,
        ),
      }
      return { ok: true, valor: null }
    }),
    adicionarExercicioDaBiblioteca: vi.fn<Dados['adicionarExercicioDaBiblioteca']>(async (diaId, exercicioKey, parametros) => {
      const dia = plano.dias.find((d) => d.id === diaId)
      if (!dia) return { ok: false, erro: 'Dia de treino inválido' }
      if (dia.exercicios.some((e) => e.exercicioKey === exercicioKey)) {
        return { ok: false, erro: 'Este exercício já está neste dia' }
      }
      if (dia.exercicios.length >= 12) return { ok: false, erro: 'Este dia já tem o máximo de 12 exercícios' }
      contador += 1
      plano = {
        ...plano,
        dias: plano.dias.map((d) =>
          d.id === diaId
            ? { ...d, exercicios: [...d.exercicios, { id: `pe-${contador}`, exercicioKey, ...parametros }] }
            : d,
        ),
      }
      return { ok: true, valor: null }
    }),
    atualizarExercicioDoPlano: vi.fn<Dados['atualizarExercicioDoPlano']>(async (idDoPlano, p) => {
      let achou = false
      plano = {
        ...plano,
        dias: plano.dias.map((d) => ({
          ...d,
          exercicios: d.exercicios.map((e) => {
            if (e.id !== idDoPlano) return e
            achou = true
            return { ...e, series: p.series, repsMin: p.repsMin, repsMax: p.repsMax, descansoSeg: p.descansoSeg }
          }),
        })),
      }
      return { ok: true, valor: achou }
    }),
    trocarExercicioDoPlano: vi.fn<Dados['trocarExercicioDoPlano']>(async (idDoPlano, novaChave, p) => {
      const dia = plano.dias.find((d) => d.exercicios.some((e) => e.id === idDoPlano))
      if (!dia) return { ok: false, erro: 'Exercício do plano inválido' }
      if (dia.exercicios.some((e) => e.exercicioKey === novaChave && e.id !== idDoPlano)) {
        return { ok: false, erro: 'Este exercício já está neste dia' }
      }
      contador += 1
      plano = {
        ...plano,
        dias: plano.dias.map((d) =>
          d === dia
            ? {
                ...d,
                exercicios: d.exercicios.map((e) =>
                  e.id === idDoPlano ? { id: `pe-troca-${contador}`, exercicioKey: novaChave, ...p } : e,
                ),
              }
            : d,
        ),
      }
      return { ok: true, valor: null }
    }),
    reordenarExerciciosDoDia: vi.fn<Dados['reordenarExerciciosDoDia']>(async (diaId, ids) => {
      const dia = plano.dias.find((d) => d.id === diaId)
      if (!dia) return { ok: false, erro: 'Dia de treino inválido' }
      const porId = new Map(dia.exercicios.map((e) => [e.id, e]))
      if (ids.length !== dia.exercicios.length || ids.some((i) => !porId.has(i))) {
        return { ok: false, erro: 'A lista de exercícios não corresponde ao dia' }
      }
      plano = {
        ...plano,
        dias: plano.dias.map((d) => (d === dia ? { ...d, exercicios: ids.map((i) => porId.get(i) as (typeof dia.exercicios)[number]) } : d)),
      }
      return { ok: true, valor: null }
    }),
    removerExercicioDoPlano: vi.fn<Dados['removerExercicioDoPlano']>(async (idDoPlano) => {
      const dia = plano.dias.find((d) => d.exercicios.some((e) => e.id === idDoPlano))
      if (!dia) return { ok: true, valor: false }
      if (dia.exercicios.length <= 1) return { ok: false, erro: 'Cada dia precisa de pelo menos 1 exercício' }
      plano = {
        ...plano,
        dias: plano.dias.map((d) => (d === dia ? { ...d, exercicios: d.exercicios.filter((e) => e.id !== idDoPlano) } : d)),
      }
      return { ok: true, valor: true }
    }),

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
    carregarUltimasSeries: vi.fn<Dados['carregarUltimasSeries']>(async (chaves, antesDe) => {
      const valor: SerieRegistada[] = []
      for (const chave of chaves) {
        const doExercicio = series.filter((s) => s.exercicioKey === chave && s.data < antesDe)
        const ultima = doExercicio.map((s) => s.data).sort().pop()
        for (const s of doExercicio.filter((x) => x.data === ultima).sort((a, b) => a.numero - b.numero)) {
          valor.push({ exercicioKey: s.exercicioKey, numero: s.numero, reps: s.reps, pesoKg: s.pesoKg })
        }
      }
      return { ok: true, valor }
    }),
    carregarMetasDoPlano: vi.fn<Dados['carregarMetasDoPlano']>(async () => ({ ok: true, valor: [...(base.metasDoPlano ?? [])] })),
    carregarPausas: vi.fn<Dados['carregarPausas']>(async () => ({ ok: true, valor: [...pausas].sort() })),
    declararPausa: vi.fn<Dados['declararPausa']>(async () => {
      const semana = segundaDaSemana(base.hoje ?? dataIsoLisboa(new Date()))
      if (!pausas.includes(semana)) {
        if (pausas.some((p) => p > somarDias(semana, -56))) {
          return { ok: false, erro: 'Só podes pausar uma semana a cada 8 semanas' }
        }
        pausas = [...pausas, semana]
      }
      return { ok: true, valor: null }
    }),
    cancelarPausa: vi.fn<Dados['cancelarPausa']>(async () => {
      const semana = segundaDaSemana(base.hoje ?? dataIsoLisboa(new Date()))
      const havia = pausas.includes(semana)
      pausas = pausas.filter((p) => p !== semana)
      return { ok: true, valor: havia }
    }),
    carregarNotasDoDia: vi.fn<Dados['carregarNotasDoDia']>(async (data) => ({
      ok: true,
      valor: notas.filter((n) => n.data === data).map(({ exercicioKey, texto }) => ({ exercicioKey, texto })),
    })),
    guardarNota: vi.fn<Dados['guardarNota']>(async (data, exercicioKey, texto) => {
      notas = notas.filter((n) => !(n.data === data && n.exercicioKey === exercicioKey))
      if (texto.trim() !== '') notas.push({ data, exercicioKey, texto: texto.trim() })
      return { ok: true, valor: null }
    }),
    carregarUltimasNotas: vi.fn<Dados['carregarUltimasNotas']>(async (chaves, antesDe) => {
      const valor: UltimaNota[] = []
      for (const chave of chaves) {
        const ultima = notas
          .filter((n) => n.exercicioKey === chave && n.data < antesDe)
          .sort((a, b) => b.data.localeCompare(a.data))[0]
        if (ultima) valor.push({ exercicioKey: ultima.exercicioKey, data: ultima.data, texto: ultima.texto })
      }
      return { ok: true, valor }
    }),
    carregarSeriesPorMusculo: vi.fn<Dados['carregarSeriesPorMusculo']>(async () => {
      const contagem = new Map<string, SeriesDoMusculo>()
      for (const s of series) {
        const grupo = exercicioPorKey(s.exercicioKey)?.grupo
        if (!grupo) continue
        const semana = segundaDaSemana(s.data)
        const chave = `${semana}|${grupo}`
        const atual = contagem.get(chave)
        if (atual) atual.series += 1
        else contagem.set(chave, { semana, grupo, series: 1 })
      }
      return { ok: true, valor: [...contagem.values()].sort((a, b) => a.semana.localeCompare(b.semana)) }
    }),
    carregarHistoricoDeCargas: vi.fn<Dados['carregarHistoricoDeCargas']>(async () => {
      // Junta o histórico que já existia com o que se registou durante o teste: fica a melhor carga de cada dia.
      const melhores = new Map<string, PontoHistorico>()
      const considerar = (p: PontoHistorico) => {
        if (p.pesoKg <= 0) return
        const chave = `${p.exercicioKey}|${p.data}`
        const atual = melhores.get(chave)
        if (!atual || p.pesoKg > atual.pesoKg || (p.pesoKg === atual.pesoKg && p.reps > atual.reps)) {
          melhores.set(chave, { ...p })
        }
      }
      historico.forEach(considerar)
      series.forEach((s) => considerar({ exercicioKey: s.exercicioKey, data: s.data, pesoKg: s.pesoKg, reps: s.reps }))
      return { ok: true, valor: [...melhores.values()].sort((a, b) => a.data.localeCompare(b.data)) }
    }),

    carregarBaseDasMetas: vi.fn<Dados['carregarBaseDasMetas']>(async () => ({
      ok: true,
      valor: base.baseDasMetas ?? { objetivo: 'musculo', corpo: null },
    })),
    carregarMetas: vi.fn<Dados['carregarMetas']>(async () => ({ ok: true, valor: metas ? { ...metas } : null })),
    guardarMetas: vi.fn<Dados['guardarMetas']>(async (novas) => {
      metas = { ...novas }
      return { ok: true, valor: null }
    }),
    carregarComida: vi.fn<Dados['carregarComida']>(async (data) => ({
      ok: true,
      valor: comida.filter((c) => c.data === data).map((c) => ({ ...c })),
    })),
    carregarComidaRecente: vi.fn<Dados['carregarComidaRecente']>(async (desde) => ({
      ok: true,
      valor: comida
        .filter((c) => c.data >= desde)
        .map((c) => ({ ...c }))
        .reverse(),
    })),
    adicionarComida: vi.fn<Dados['adicionarComida']>(async (data, alimento) => {
      contador += 1
      comida = [...comida, { ...alimento, id: `comida-${contador}`, data }]
      return { ok: true, valor: null }
    }),
    apagarComida: vi.fn<Dados['apagarComida']>(async (id) => {
      const existia = comida.some((c) => c.id === id)
      comida = comida.filter((c) => c.id !== id)
      return { ok: true, valor: existia }
    }),

    carregarLembretes: vi.fn<Dados['carregarLembretes']>(async () => ({ ok: true, valor: lembretes ? { ...lembretes } : null })),
    carregarDeitar: vi.fn<Dados['carregarDeitar']>(async () => ({ ok: true, valor: { ...deitar } })),
    guardarDeitar: vi.fn<Dados['guardarDeitar']>(async (nova) => {
      deitar = { ...nova }
      return { ok: true, valor: null }
    }),
    guardarLembretes: vi.fn<Dados['guardarLembretes']>(async (nova) => {
      lembretes = { ...nova }
      return { ok: true, valor: null }
    }),
    guardarSubscricao: vi.fn<Dados['guardarSubscricao']>(async (sub) => {
      subscricoes.set(sub.endpoint, sub)
      return { ok: true, valor: null }
    }),
    removerSubscricao: vi.fn<Dados['removerSubscricao']>(async (endpoint) => {
      subscricoes.delete(endpoint)
      return { ok: true, valor: null }
    }),
    obterChavePush: vi.fn<Dados['obterChavePush']>(async () => ({ ok: true, valor: 'B'.repeat(87) })),
    enviarNotificacaoDeTeste: vi.fn<Dados['enviarNotificacaoDeTeste']>(async () => ({
      ok: true,
      valor: { enviadas: subscricoes.size, removidas: 0, falhadas: 0 },
    })),

    carregarAcesso: vi.fn<Dados['carregarAcesso']>(async () => ({ ok: true, valor: { ...acesso } })),
    darConsentimentoBemEstar: vi.fn<Dados['darConsentimentoBemEstar']>(async () => {
      acesso = { ...acesso, consentimento: true }
      return { ok: true, valor: null }
    }),
    retirarBemEstar: vi.fn<Dados['retirarBemEstar']>(async () => {
      sono = []
      corpo = []
      diario = []
      acesso = { ...acesso, consentimento: false }
      return { ok: true, valor: null }
    }),
    carregarSono: vi.fn<Dados['carregarSono']>(async () => ({ ok: true, valor: maisRecentesPrimeiro(sono) })),
    guardarSono: vi.fn<Dados['guardarSono']>(async (data, novo) => {
      const recusa = recusaDeEscrita()
      if (recusa) return recusa
      const minutos = minutosDeSono(novo.deitou, novo.acordou)
      if (minutos === null) return { ok: false, erro: 'Duração de sono inválida' }
      sono = [...sono.filter((s) => s.data !== data), { data, ...novo, minutos }]
      return { ok: true, valor: null }
    }),
    carregarCorpo: vi.fn<Dados['carregarCorpo']>(async () => ({ ok: true, valor: maisRecentesPrimeiro(corpo) })),
    guardarCorpo: vi.fn<Dados['guardarCorpo']>(async (data, novo) => {
      const recusa = recusaDeEscrita()
      if (recusa) return recusa
      corpo = [...corpo.filter((c) => c.data !== data), { data, ...novo }]
      return { ok: true, valor: null }
    }),
    carregarDiario: vi.fn<Dados['carregarDiario']>(async () => ({ ok: true, valor: maisRecentesPrimeiro(diario) })),
    guardarDiario: vi.fn<Dados['guardarDiario']>(async (data, novo) => {
      const recusa = recusaDeEscrita()
      if (recusa) return recusa
      diario = [...diario.filter((d) => d.data !== data), { data, ...novo }]
      return { ok: true, valor: null }
    }),
    carregarSocial: vi.fn<Dados['carregarSocial']>(async () => ({
      ok: true,
      valor: social.consentimento
        ? {
            consentimento: true,
            codigo: social.codigo,
            amigos: social.amigos.map((a) => ({ ...a })),
            recebidos: social.recebidos.map((p) => ({ ...p })),
            enviados: social.enviados.map((p) => ({ ...p })),
          }
        : { consentimento: false },
    })),
    darConsentimentoSocial: vi.fn<Dados['darConsentimentoSocial']>(async () => {
      social.consentimento = true
      return { ok: true, valor: null }
    }),
    retirarSocial: vi.fn<Dados['retirarSocial']>(async () => {
      social = { ...social, consentimento: false, amigos: [], recebidos: [], enviados: [], desafios: [] }
      return { ok: true, valor: null }
    }),
    mudarCodigoDeAmigo: vi.fn<Dados['mudarCodigoDeAmigo']>(async () => {
      social.codigo = 'NOVO' + String(++contador).padStart(4, '2')
      return { ok: true, valor: social.codigo }
    }),
    pedirAmizade: vi.fn<Dados['pedirAmizade']>(async (codigo) => {
      const nome = codigosConhecidos[codigo.trim().toUpperCase()]
      if (!nome) return { ok: true, valor: 'nao-encontrado' }
      if (social.amigos.some((a) => a.nome === nome)) return { ok: true, valor: 'amigos' }
      if (social.enviados.some((p) => p.nome === nome)) return { ok: true, valor: 'ja-enviado' }
      social.enviados.push({ id: `pedido-${++contador}`, nome })
      return { ok: true, valor: 'enviado' }
    }),
    responderPedidoDeAmizade: vi.fn<Dados['responderPedidoDeAmizade']>(async (id, aceitar) => {
      const pedido = social.recebidos.find((p) => p.id === id)
      if (!pedido) return { ok: true, valor: false }
      social.recebidos = social.recebidos.filter((p) => p.id !== id)
      if (aceitar) social.amigos.push({ id: pedido.id, nome: pedido.nome, diasNaSemana: 0, diasNoMes: 0, metaSemanal: null })
      return { ok: true, valor: true }
    }),
    removerAmigo: vi.fn<Dados['removerAmigo']>(async (id) => {
      const antes = social.amigos.length + social.enviados.length
      social.amigos = social.amigos.filter((a) => a.id !== id)
      social.enviados = social.enviados.filter((p) => p.id !== id)
      return { ok: true, valor: social.amigos.length + social.enviados.length < antes }
    }),
    carregarDesafios: vi.fn<Dados['carregarDesafios']>(async () => ({
      ok: true,
      valor: social.desafios.map((d) => ({ ...d, membros: d.membros.map((m) => ({ ...m })) })),
    })),
    criarDesafio: vi.fn<Dados['criarDesafio']>(async (novo) => {
      social.desafios.push({
        id: `desafio-${++contador}`,
        nome: novo.nome,
        inicio: novo.inicio,
        fim: novo.fim,
        meu: true,
        estado: 'dentro',
        criador: 'Tu',
        membros: [{ nome: 'Tu', eu: true, dias: 0 }],
      })
      return { ok: true, valor: null }
    }),
    responderDesafio: vi.fn<Dados['responderDesafio']>(async (id, aceitar) => {
      const d = social.desafios.find((x) => x.id === id)
      if (!d || d.estado !== 'convidado') return { ok: true, valor: false }
      if (aceitar) {
        d.estado = 'dentro'
        d.membros = [{ nome: 'Tu', eu: true, dias: 0 }]
      } else {
        social.desafios = social.desafios.filter((x) => x.id !== id)
      }
      return { ok: true, valor: true }
    }),
    sairDoDesafio: vi.fn<Dados['sairDoDesafio']>(async (id) => {
      const antes = social.desafios.length
      social.desafios = social.desafios.filter((x) => x.id !== id)
      return { ok: true, valor: social.desafios.length < antes }
    }),

    apagarEntradaBemEstar: vi.fn<Dados['apagarEntradaBemEstar']>(async (tipo, data) => {
      const antes = sono.length + corpo.length + diario.length
      if (tipo === 'sono') sono = sono.filter((s) => s.data !== data)
      if (tipo === 'corpo') corpo = corpo.filter((c) => c.data !== data)
      if (tipo === 'diario') diario = diario.filter((d) => d.data !== data)
      return { ok: true, valor: sono.length + corpo.length + diario.length < antes }
    }),

    exportarDados: vi.fn<Dados['exportarDados']>(async () => ({ ok: true, valor: JSON.stringify({ favoritos }, null, 2) })),
    apagarDadosDoCorpo: vi.fn<Dados['apagarDadosDoCorpo']>(async () => ({ ok: true, valor: null })),
    apagarConta: vi.fn<Dados['apagarConta']>(async () => ({ ok: true, valor: null })),

    carregarFavoritos: vi.fn<Dados['carregarFavoritos']>(async () => ({ ok: true, valor: [...favoritos] })),
    guardarFavorito: vi.fn<Dados['guardarFavorito']>(async (id) => {
      if (!favoritos.includes(id)) favoritos = [id, ...favoritos]
      return { ok: true, valor: null }
    }),
    removerFavorito: vi.fn<Dados['removerFavorito']>(async (id) => {
      favoritos = favoritos.filter((f) => f !== id)
      return { ok: true, valor: null }
    }),
  }

  return { ...padrao, ...parcial }
}
