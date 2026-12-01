import type { DiasPorSemana, DuracaoMin, Equipamento, Nivel, Objetivo } from '../plano/tipos'
import type { Sexo } from '../dados/tipos'

export type Opcao<T> = { valor: T; titulo: string; descricao?: string }

export const OPCOES_OBJETIVO: readonly Opcao<Objetivo>[] = [
  { valor: 'musculo', titulo: 'Ganhar músculo', descricao: 'Mais volume e repetições médias.' },
  { valor: 'perder-gordura', titulo: 'Perder gordura', descricao: 'Treinos dinâmicos, com descansos curtos.' },
  { valor: 'forca', titulo: 'Ganhar força', descricao: 'Cargas mais pesadas e poucas repetições.' },
  { valor: 'saude', titulo: 'Saúde e bem-estar', descricao: 'Um treino equilibrado e sustentável.' },
]

export const OPCOES_NIVEL: readonly Opcao<Nivel>[] = [
  { valor: 'iniciante', titulo: 'Iniciante', descricao: 'Menos de 6 meses de treino regular.' },
  { valor: 'intermedio', titulo: 'Intermédio', descricao: 'Entre 6 meses e 2 anos de treino.' },
  { valor: 'avancado', titulo: 'Avançado', descricao: 'Mais de 2 anos de treino consistente.' },
]

export const OPCOES_DIAS_POR_SEMANA: readonly Opcao<DiasPorSemana>[] = [
  { valor: 2, titulo: '2' },
  { valor: 3, titulo: '3' },
  { valor: 4, titulo: '4' },
  { valor: 5, titulo: '5' },
  { valor: 6, titulo: '6' },
]

export const OPCOES_EQUIPAMENTO: readonly Opcao<Equipamento>[] = [
  { valor: 'ginasio', titulo: 'Ginásio completo', descricao: 'Barras, máquinas e polias.' },
  { valor: 'halteres', titulo: 'Halteres em casa', descricao: 'Alguns halteres e o chão.' },
  { valor: 'casa', titulo: 'Em casa, sem material', descricao: 'Só o peso do corpo e uma cadeira.' },
]

export const OPCOES_DURACAO: readonly Opcao<DuracaoMin>[] = [
  { valor: 30, titulo: '30 minutos', descricao: '4 exercícios por treino.' },
  { valor: 45, titulo: '45 minutos', descricao: '5 exercícios por treino.' },
  { valor: 60, titulo: '1 hora', descricao: '6 exercícios por treino.' },
  { valor: 90, titulo: '1 hora e meia', descricao: '7 exercícios por treino.' },
]

export const OPCOES_SEXO: readonly Opcao<Sexo>[] = [
  { valor: 'masculino', titulo: 'Masculino' },
  { valor: 'feminino', titulo: 'Feminino' },
]

/** Dias da semana por ordem: o número é o dia (1 = segunda ... 7 = domingo). */
export const DIAS_DA_SEMANA: readonly { iso: number; curto: string; completo: string }[] = [
  { iso: 1, curto: 'Seg', completo: 'segunda-feira' },
  { iso: 2, curto: 'Ter', completo: 'terça-feira' },
  { iso: 3, curto: 'Qua', completo: 'quarta-feira' },
  { iso: 4, curto: 'Qui', completo: 'quinta-feira' },
  { iso: 5, curto: 'Sex', completo: 'sexta-feira' },
  { iso: 6, curto: 'Sáb', completo: 'sábado' },
  { iso: 7, curto: 'Dom', completo: 'domingo' },
]

export const TEXTO_OBJETIVO: Readonly<Record<Objetivo, string>> = {
  musculo: 'Ganhar músculo',
  'perder-gordura': 'Perder gordura',
  forca: 'Ganhar força',
  saude: 'Saúde e bem-estar',
}

export const TEXTO_EQUIPAMENTO: Readonly<Record<Equipamento, string>> = {
  ginasio: 'Ginásio',
  halteres: 'Halteres em casa',
  casa: 'Em casa, sem material',
}
