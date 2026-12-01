import type { Dia } from '../lib/dias'

export type Exercicio = {
  id: string
  nome: string
  series: number
  /** Texto, porque pode ser um intervalo ("6-8") ou um tempo ("45 s"). */
  reps: string
}

export type PlanoDia =
  | { tipo: 'treino'; foco: string; exercicios: readonly Exercicio[] }
  | { tipo: 'descanso'; foco: string; sugestao: string }

/** Cópia do treino.json do bot. Na Fase 2 passa a vir da base de dados. */
export const PLANO: Readonly<Record<Dia, PlanoDia>> = {
  segunda: {
    tipo: 'descanso',
    foco: 'Descanso ativo',
    sugestao: '10 minutos de mobilidade ou uma caminhada de 20 minutos.',
  },
  terça: {
    tipo: 'treino',
    foco: 'Peito, ombros e tríceps',
    exercicios: [
      { id: 'supino-plano', nome: 'Supino plano com barra', series: 4, reps: '6-8' },
      { id: 'supino-inclinado', nome: 'Supino inclinado com halteres', series: 3, reps: '8-10' },
      { id: 'press-militar', nome: 'Press militar com halteres', series: 3, reps: '8-10' },
      { id: 'elevacoes-laterais', nome: 'Elevações laterais', series: 3, reps: '12-15' },
      { id: 'extensoes-triceps', nome: 'Extensões de tríceps na polia', series: 3, reps: '10-12' },
      { id: 'triceps-frances', nome: 'Tríceps francês', series: 3, reps: '8-12' },
    ],
  },
  quarta: {
    tipo: 'descanso',
    foco: 'Descanso ativo',
    sugestao: 'Caminhada de 30 minutos. Hoje o músculo recupera: come proteína e dorme bem.',
  },
  quinta: {
    tipo: 'treino',
    foco: 'Costas, bíceps e abdominais',
    exercicios: [
      { id: 'remada-barra', nome: 'Remada com barra', series: 4, reps: '6-8' },
      { id: 'puxada-alta', nome: 'Puxada na polia alta', series: 3, reps: '8-10' },
      { id: 'remada-sentado', nome: 'Remada sentado na polia', series: 3, reps: '10-12' },
      { id: 'rosca-direta', nome: 'Rosca direta com barra', series: 3, reps: '8-10' },
      { id: 'rosca-martelo', nome: 'Rosca martelo', series: 3, reps: '10-12' },
      { id: 'prancha', nome: 'Prancha', series: 3, reps: '45 s' },
      { id: 'elevacao-pernas', nome: 'Elevação de pernas', series: 3, reps: '12-15' },
    ],
  },
  sexta: {
    tipo: 'descanso',
    foco: 'Descanso ativo',
    sugestao: 'Caminhada de 30 minutos ou 10 minutos de mobilidade.',
  },
  sábado: {
    tipo: 'descanso',
    foco: 'Descanso ativo',
    sugestao: 'Atividade ao ar livre à tua escolha. Mexe-te pelo menos 30 minutos.',
  },
  domingo: {
    tipo: 'descanso',
    foco: 'Descanso e preparação',
    sugestao: 'Planeia as refeições e deixa a mochila do ginásio pronta para terça.',
  },
}

export function temTreino(dia: Dia): boolean {
  return PLANO[dia].tipo === 'treino'
}
