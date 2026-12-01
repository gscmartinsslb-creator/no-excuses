import type {
  DiaPlano,
  DiasPorSemana,
  Equipamento,
  ExercicioBiblioteca,
  ExercicioPlano,
  Grupo,
  Movimento,
  Nivel,
  Objetivo,
  Plano,
  Requisito,
  RespostasPlano,
} from './tipos'
import { DIAS_POR_SEMANA, DURACOES, EQUIPAMENTOS, NIVEIS, OBJETIVOS } from './tipos'
import { minutosEstimados } from './duracao'

/** Um treino pode passar até 10% do tempo escolhido; acima disso é encurtado. */
export const TOLERANCIA_DE_TEMPO = 1.1
const MIN_EXERCICIOS_POR_DIA = 3
const MIN_SERIES = 2

/*
 * Gerador de plano POR REGRAS. Não usa IA: o mesmo questionário dá sempre o mesmo plano,
 * e só pode usar exercícios que existem na biblioteca. Isto torna-o previsível e testável.
 */

const RANK_REQUISITO: Readonly<Record<Requisito, number>> = { corpo: 0, halteres: 1, ginasio: 2 }
const RANK_EQUIPAMENTO: Readonly<Record<Equipamento, number>> = { casa: 0, halteres: 1, ginasio: 2 }
const RANK_NIVEL: Readonly<Record<Nivel, number>> = { iniciante: 0, intermedio: 1, avancado: 2 }

/** Quantos exercícios cabem numa sessão, consoante a duração. */
const EXERCICIOS_POR_DURACAO: Readonly<Record<number, number>> = { 30: 4, 45: 5, 60: 6, 90: 7 }

/** Dias da semana sugeridos para cada número de treinos (1 = segunda ... 7 = domingo). */
export function diasPadrao(diasPorSemana: DiasPorSemana): number[] {
  switch (diasPorSemana) {
    case 2:
      return [2, 4]
    case 3:
      return [1, 3, 5]
    case 4:
      return [1, 2, 4, 5]
    case 5:
      return [1, 2, 3, 4, 5]
    case 6:
      return [1, 2, 3, 4, 5, 6]
  }
}

type TipoDia = 'corpo-a' | 'corpo-b' | 'empurrar' | 'puxar' | 'pernas' | 'superior' | 'inferior'

type Ranhura = {
  movimento?: Movimento
  grupo?: Grupo
  composto?: boolean
  /** Chaves a escolher primeiro, por esta ordem. */
  preferir?: readonly string[]
  /** Chaves que nunca servem nesta ranhura. */
  evitar?: readonly string[]
  /** Tentada se a ranhura principal não encontrar nenhum exercício permitido. */
  alternativa?: Ranhura
}

type DefinicaoDia = {
  nome: string
  foco: string
  /** Grupos musculares do dia, usados para completar sessões quando as ranhuras não chegam. */
  grupos: readonly Grupo[]
  /** Exercícios que nunca devem entrar neste tipo de dia, nem como complemento. */
  excluir?: readonly string[]
  ranhuras: readonly Ranhura[]
}

const POSTERIORES_DO_OMBRO = ['face-pull', 'elevacoes-posteriores', 'elevacao-t-deitado'] as const
const COSTAS: Ranhura = { grupo: 'costas' }

const TIPOS_DIA: Readonly<Record<TipoDia, DefinicaoDia>> = {
  'corpo-a': {
    nome: 'Corpo inteiro A',
    foco: 'Corpo inteiro',
    grupos: ['quadriceps', 'peito', 'costas', 'ombros', 'gluteos', 'posterior', 'core', 'biceps', 'triceps', 'gemeos'],
    ranhuras: [
      { movimento: 'agachar', composto: true },
      { movimento: 'empurrar-horizontal', composto: true },
      { movimento: 'puxar-horizontal', composto: true, alternativa: COSTAS },
      { movimento: 'empurrar-vertical', composto: true },
      { movimento: 'dobrar-anca', composto: true },
      { grupo: 'core' },
    ],
  },
  'corpo-b': {
    nome: 'Corpo inteiro B',
    foco: 'Corpo inteiro',
    grupos: ['posterior', 'gluteos', 'ombros', 'costas', 'quadriceps', 'peito', 'core', 'biceps', 'triceps', 'gemeos'],
    ranhuras: [
      { movimento: 'dobrar-anca', composto: true },
      { movimento: 'empurrar-vertical', composto: true },
      { movimento: 'puxar-vertical', composto: true, alternativa: COSTAS },
      { movimento: 'afundo', composto: true },
      { movimento: 'empurrar-horizontal', composto: true },
      { grupo: 'core' },
    ],
  },
  empurrar: {
    nome: 'Empurrar',
    foco: 'Peito, ombros e tríceps',
    grupos: ['peito', 'ombros', 'triceps'],
    excluir: POSTERIORES_DO_OMBRO, // trabalham a parte de trás do ombro: são de puxar
    ranhuras: [
      { movimento: 'empurrar-horizontal', composto: true },
      { movimento: 'empurrar-vertical', composto: true },
      { grupo: 'peito', composto: false },
      { grupo: 'ombros', composto: false, evitar: POSTERIORES_DO_OMBRO },
      { grupo: 'triceps', composto: false },
      { movimento: 'empurrar-horizontal', composto: true },
    ],
  },
  puxar: {
    nome: 'Puxar',
    foco: 'Costas e bíceps',
    // O core fica no fim: só entra quando faltam opções de costas e bíceps (ex.: treino em casa sem material).
    grupos: ['costas', 'ombros', 'biceps', 'core'],
    ranhuras: [
      { movimento: 'puxar-vertical', composto: true, alternativa: COSTAS },
      { movimento: 'puxar-horizontal', composto: true, alternativa: COSTAS },
      { grupo: 'ombros', composto: false, preferir: POSTERIORES_DO_OMBRO },
      { grupo: 'biceps' },
      { movimento: 'puxar-horizontal', composto: true },
      { grupo: 'biceps' },
    ],
  },
  pernas: {
    nome: 'Pernas',
    foco: 'Pernas, glúteos e core',
    grupos: ['quadriceps', 'posterior', 'gluteos', 'core', 'gemeos'],
    ranhuras: [
      { movimento: 'agachar', composto: true },
      { movimento: 'dobrar-anca', composto: true },
      { movimento: 'afundo', composto: true },
      { grupo: 'quadriceps', composto: false },
      { grupo: 'core' },
      { grupo: 'posterior', composto: false },
      { grupo: 'gemeos' },
    ],
  },
  superior: {
    nome: 'Superior',
    foco: 'Parte superior do corpo',
    grupos: ['peito', 'costas', 'ombros', 'biceps', 'triceps'],
    ranhuras: [
      { movimento: 'empurrar-horizontal', composto: true },
      { movimento: 'puxar-horizontal', composto: true, alternativa: COSTAS },
      { movimento: 'empurrar-vertical', composto: true },
      { movimento: 'puxar-vertical', composto: true, alternativa: COSTAS },
      { grupo: 'biceps' },
      { grupo: 'triceps', composto: false },
    ],
  },
  inferior: {
    nome: 'Inferior',
    foco: 'Pernas e glúteos',
    grupos: ['quadriceps', 'posterior', 'gluteos', 'core', 'gemeos'],
    ranhuras: [
      { movimento: 'agachar', composto: true },
      { movimento: 'dobrar-anca', composto: true },
      { movimento: 'afundo', composto: true },
      { grupo: 'quadriceps', composto: false },
      { grupo: 'core' },
      { grupo: 'gemeos' },
      { grupo: 'posterior', composto: false },
    ],
  },
}

const DIVISOES: Readonly<Record<DiasPorSemana, readonly TipoDia[]>> = {
  2: ['corpo-a', 'corpo-b'],
  3: ['empurrar', 'puxar', 'pernas'],
  4: ['superior', 'inferior', 'superior', 'inferior'],
  5: ['empurrar', 'puxar', 'pernas', 'superior', 'inferior'],
  6: ['empurrar', 'puxar', 'pernas', 'empurrar', 'puxar', 'pernas'],
}

function permitido(e: ExercicioBiblioteca, equipamento: Equipamento, nivel: Nivel): boolean {
  return (
    RANK_REQUISITO[e.requer] <= RANK_EQUIPAMENTO[equipamento] && RANK_NIVEL[e.nivelMin] <= RANK_NIVEL[nivel]
  )
}

function coincide(e: ExercicioBiblioteca, r: Ranhura): boolean {
  return (
    (r.movimento === undefined || e.movimento === r.movimento) &&
    (r.grupo === undefined || e.grupo === r.grupo) &&
    (r.composto === undefined || e.composto === r.composto) &&
    !(r.evitar?.includes(e.key) ?? false)
  )
}

function ordemDePreferencia(e: ExercicioBiblioteca, r: Ranhura): number {
  const i = r.preferir?.indexOf(e.key) ?? -1
  return i === -1 ? Number.MAX_SAFE_INTEGER : i
}

/** Escolhe o primeiro exercício adequado, preferindo os que ainda não apareceram no plano. */
function escolher(
  disponiveis: readonly ExercicioBiblioteca[],
  ranhura: Ranhura,
  usadosNoDia: ReadonlySet<string>,
  usadosNoPlano: ReadonlySet<string>,
): ExercicioBiblioteca | undefined {
  const tentar = (r: Ranhura): ExercicioBiblioteca | undefined => {
    const lista = disponiveis
      .filter((e) => !usadosNoDia.has(e.key) && coincide(e, r))
      .map((e, posicao) => ({ e, posicao }))
      .sort((a, b) => ordemDePreferencia(a.e, r) - ordemDePreferencia(b.e, r) || a.posicao - b.posicao)
      .map((x) => x.e)
    return lista.find((e) => !usadosNoPlano.has(e.key)) ?? lista[0]
  }
  const principal = tentar(ranhura)
  if (principal) return principal
  return ranhura.alternativa ? tentar(ranhura.alternativa) : undefined
}

type Prescricao = Omit<ExercicioPlano, 'exercicioKey'>

function prescricao(objetivo: Objetivo, nivel: Nivel, e: ExercicioBiblioteca): Prescricao {
  if (e.tempo) {
    return nivel === 'iniciante'
      ? { series: 2, repsMin: 20, repsMax: 30, descansoSeg: 45 }
      : { series: 3, repsMin: 30, repsMax: 45, descansoSeg: 45 }
  }

  const seriesBase = e.composto
    ? { iniciante: 3, intermedio: 4, avancado: 4 }[nivel]
    : { iniciante: 2, intermedio: 3, avancado: 3 }[nivel]
  let series = seriesBase
  if (objetivo === 'saude') series = Math.min(series, 3)
  if (objetivo === 'forca' && e.composto && nivel === 'avancado') series = 5

  let reps: readonly [number, number]
  let descansoSeg: number
  switch (objetivo) {
    case 'musculo':
      reps = e.composto ? (nivel === 'iniciante' ? [8, 12] : [6, 10]) : [10, 15]
      descansoSeg = e.composto ? 90 : 60
      break
    case 'forca':
      reps = e.composto ? (nivel === 'iniciante' ? [5, 8] : [3, 6]) : [8, 12]
      descansoSeg = e.composto ? (nivel === 'iniciante' ? 120 : 150) : 90
      break
    case 'perder-gordura':
      reps = e.composto ? [8, 12] : [12, 15]
      descansoSeg = e.composto ? 60 : 45
      break
    case 'saude':
      reps = e.composto ? [10, 15] : [12, 15]
      descansoSeg = e.composto ? 75 : 60
      break
  }
  return { series, repsMin: reps[0], repsMax: reps[1], descansoSeg }
}

/**
 * Faz o treino caber no tempo escolhido, por esta ordem:
 *  1. tira os últimos exercícios (os menos prioritários), mantendo pelo menos 3;
 *  2. reduz séries, a começar pelo exercício que tem mais;
 *  3. encurta os descansos.
 */
function ajustarAoTempo(
  exercicios: readonly ExercicioPlano[],
  duracaoMin: number,
  ehDeTempo: (key: string) => boolean,
): ExercicioPlano[] {
  const limite = duracaoMin * TOLERANCIA_DE_TEMPO
  let lista = exercicios.map((e) => ({ ...e }))
  const demasiado = () => minutosEstimados(lista, ehDeTempo) > limite

  while (demasiado() && lista.length > MIN_EXERCICIOS_POR_DIA) lista.pop()

  while (demasiado()) {
    let alvo = -1
    lista.forEach((e, i) => {
      if (e.series > MIN_SERIES && (alvo === -1 || e.series >= (lista[alvo] as ExercicioPlano).series)) alvo = i
    })
    if (alvo === -1) break
    ;(lista[alvo] as ExercicioPlano).series -= 1
  }

  for (const tecto of [90, 60]) {
    if (!demasiado()) break
    lista = lista.map((e) => ({ ...e, descansoSeg: Math.min(e.descansoSeg, tecto) }))
  }
  return lista
}

function validarRespostas(r: RespostasPlano): void {
  if (!OBJETIVOS.includes(r.objetivo)) throw new Error(`Objetivo inválido: ${String(r.objetivo)}`)
  if (!NIVEIS.includes(r.nivel)) throw new Error(`Nível inválido: ${String(r.nivel)}`)
  if (!EQUIPAMENTOS.includes(r.equipamento)) throw new Error(`Equipamento inválido: ${String(r.equipamento)}`)
  if (!DURACOES.includes(r.duracaoMin)) throw new Error(`Duração inválida: ${String(r.duracaoMin)}`)
  if (!DIAS_POR_SEMANA.includes(r.diasPorSemana)) throw new Error(`Dias por semana inválidos: ${String(r.diasPorSemana)}`)

  if (r.diasSemana.length !== r.diasPorSemana) {
    throw new Error(`Escolhe exatamente ${r.diasPorSemana} dias da semana (escolheste ${r.diasSemana.length}).`)
  }
  if (new Set(r.diasSemana).size !== r.diasSemana.length) {
    throw new Error('Os dias da semana não podem repetir-se.')
  }
  if (r.diasSemana.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) {
    throw new Error('Os dias da semana têm de ir de 1 (segunda) a 7 (domingo).')
  }
}

/** Gera o plano semanal. Lança um erro claro se as respostas forem incoerentes. */
export function gerarPlano(respostas: RespostasPlano, biblioteca: readonly ExercicioBiblioteca[]): Plano {
  validarRespostas(respostas)

  const disponiveis = biblioteca.filter((e) => permitido(e, respostas.equipamento, respostas.nivel))
  const tipos = DIVISOES[respostas.diasPorSemana]
  const alvo = EXERCICIOS_POR_DURACAO[respostas.duracaoMin] ?? 5
  const dias = [...respostas.diasSemana].sort((a, b) => a - b)

  const usadosNoPlano = new Set<string>()
  const resultado: DiaPlano[] = []
  const tempoPorKey = new Map(biblioteca.map((e) => [e.key, e.tempo]))
  const ehDeTempo = (key: string) => tempoPorKey.get(key) ?? false

  tipos.forEach((tipo, indice) => {
    const def = TIPOS_DIA[tipo]
    const repeticoes = tipos.filter((t) => t === tipo).length
    const ocorrencia = tipos.slice(0, indice + 1).filter((t) => t === tipo).length
    const nome = repeticoes > 1 ? `${def.nome} ${ocorrencia === 1 ? 'A' : 'B'}` : def.nome

    const escolhidos: ExercicioBiblioteca[] = []
    const usadosNoDia = new Set<string>()

    for (const ranhura of def.ranhuras.slice(0, alvo)) {
      const e = escolher(disponiveis, ranhura, usadosNoDia, usadosNoPlano)
      if (e) {
        escolhidos.push(e)
        usadosNoDia.add(e.key)
      }
    }

    // Se faltarem exercícios (poucas opções no equipamento) ou a sessão for longa, completa com o mesmo tipo de dia.
    while (escolhidos.length < alvo) {
      const candidatos = disponiveis
        .filter(
          (e) => !usadosNoDia.has(e.key) && def.grupos.includes(e.grupo) && !(def.excluir?.includes(e.key) ?? false),
        )
        .map((e, posicao) => ({ e, posicao }))
        .sort(
          (a, b) =>
            Number(usadosNoPlano.has(a.e.key)) - Number(usadosNoPlano.has(b.e.key)) ||
            def.grupos.indexOf(a.e.grupo) - def.grupos.indexOf(b.e.grupo) ||
            a.posicao - b.posicao,
        )
      const extra = candidatos[0]?.e
      if (!extra) break
      escolhidos.push(extra)
      usadosNoDia.add(extra.key)
    }

    const prescritos = escolhidos.map((e) => ({
      exercicioKey: e.key,
      ...prescricao(respostas.objetivo, respostas.nivel, e),
    }))
    const exercicios = ajustarAoTempo(prescritos, respostas.duracaoMin, ehDeTempo)
    // Só conta como "já usado no plano" o que ficou mesmo no treino.
    exercicios.forEach((e) => usadosNoPlano.add(e.exercicioKey))

    resultado.push({
      posicao: indice + 1,
      diaSemana: dias[indice] as number,
      nome,
      foco: def.foco,
      exercicios,
    })
  })

  return { diasPorSemana: respostas.diasPorSemana, dias: resultado }
}
