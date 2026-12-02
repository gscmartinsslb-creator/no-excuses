export const GRUPOS = [
  'peito',
  'costas',
  'ombros',
  'biceps',
  'triceps',
  'quadriceps',
  'posterior',
  'gluteos',
  'gemeos',
  'core',
] as const
export type Grupo = (typeof GRUPOS)[number]

export const MOVIMENTOS = [
  'empurrar-horizontal',
  'empurrar-vertical',
  'puxar-horizontal',
  'puxar-vertical',
  'agachar',
  'dobrar-anca',
  'afundo',
  'isolamento',
  'core',
] as const
export type Movimento = (typeof MOVIMENTOS)[number]

/** O material de que o exercício precisa. */
export const REQUISITOS = ['corpo', 'halteres', 'ginasio'] as const
export type Requisito = (typeof REQUISITOS)[number]

export const NIVEIS = ['iniciante', 'intermedio', 'avancado'] as const
export type Nivel = (typeof NIVEIS)[number]

export const OBJETIVOS = ['musculo', 'perder-gordura', 'forca', 'saude'] as const
export type Objetivo = (typeof OBJETIVOS)[number]

/** Onde a pessoa treina. Cada nível inclui o anterior (ginásio inclui halteres inclui casa). */
export const EQUIPAMENTOS = ['casa', 'halteres', 'ginasio'] as const
export type Equipamento = (typeof EQUIPAMENTOS)[number]

export const DURACOES = [30, 45, 60, 90] as const
export type DuracaoMin = (typeof DURACOES)[number]

export const DIAS_POR_SEMANA = [2, 3, 4, 5, 6] as const
export type DiasPorSemana = (typeof DIAS_POR_SEMANA)[number]

export type ExercicioBiblioteca = {
  key: string
  nome: string
  grupo: Grupo
  movimento: Movimento
  requer: Requisito
  nivelMin: Nivel
  composto: boolean
  /** Exercícios medidos em segundos (ex.: prancha) em vez de repetições. */
  tempo: boolean
}

/** O que o questionário pergunta e o gerador precisa para montar o plano. */
export type RespostasPlano = {
  objetivo: Objetivo
  nivel: Nivel
  diasPorSemana: DiasPorSemana
  /** Dias da semana escolhidos: 1 = segunda ... 7 = domingo. */
  diasSemana: readonly number[]
  equipamento: Equipamento
  duracaoMin: DuracaoMin
}

/** Um exercício criado pelo utilizador. A chave no plano e nos registos é "u:<id>". */
export type ExercicioProprio = {
  nome: string
  grupo: Grupo
  /** Medido em segundos (ex.: prancha) em vez de repetições. */
  tempo: boolean
}

/** O que o utilizador preenche ao criar um exercício próprio (já validado e convertido). */
export type NovoExercicioProprio = ExercicioProprio & {
  series: number
  repsMin: number
  repsMax: number
  descansoSeg: number
}

/** O que se escolhe ao juntar um exercício da biblioteca ao treino. */
export type ParametrosExercicio = {
  series: number
  repsMin: number
  repsMax: number
  descansoSeg: number
}

export type ExercicioPlano = {
  /** Identificador na base de dados (só existe em planos já guardados). */
  id?: string
  /** Chave da biblioteca ("supino-plano") ou de um exercício próprio ("u:<id>"). */
  exercicioKey: string
  series: number
  repsMin: number
  repsMax: number
  descansoSeg: number
}

export type DiaPlano = {
  /** Identificador na base de dados (só existe em planos já guardados). */
  id?: string
  /** Ordem dentro do plano, a começar em 1. */
  posicao: number
  /** 1 = segunda ... 7 = domingo. */
  diaSemana: number
  nome: string
  foco: string
  exercicios: readonly ExercicioPlano[]
}

export type Plano = {
  diasPorSemana: number
  dias: readonly DiaPlano[]
  /** Os exercícios criados pelo utilizador que aparecem neste plano, pela chave "u:<id>". */
  proprios?: Readonly<Record<string, ExercicioProprio>>
}
