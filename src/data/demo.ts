/**
 * Dados FALSOS, só para a Fase 1 (ver o aspeto). Na Fase 2 são substituídos pelos dados reais.
 */

export type Frase = { id: string; texto: string; autor: string }

export const FRASES: readonly Frase[] = [
  { id: 'q1', texto: 'Disciplina é fazer o que odeias como se o adorasses.', autor: 'Mike Tyson' },
  { id: 'q2', texto: 'Ninguém vem salvar-te.', autor: 'David Goggins' },
  { id: 'q3', texto: 'A disciplina é a ponte entre objetivos e conquistas.', autor: 'Jim Rohn' },
  { id: 'q4', texto: 'Não conto os abdominais. Só começo a contar quando começa a doer.', autor: 'Muhammad Ali' },
  { id: 'q5', texto: 'O que não me mata torna-me mais forte.', autor: 'Friedrich Nietzsche' },
  { id: 'q6', texto: 'Água mole em pedra dura, tanto bate até que fura.', autor: 'Provérbio português' },
  { id: 'q7', texto: 'Não importa quão devagar vás, desde que não pares.', autor: 'Confúcio' },
  { id: 'q8', texto: 'Disciplina é igual a liberdade.', autor: 'Jocko Willink' },
]

export type UltimaVez = { kg: number; reps: number }

/** O que fizeste na última vez, por exercício. */
export const ULTIMA_VEZ: Readonly<Record<string, UltimaVez>> = {
  'supino-plano': { kg: 60, reps: 8 },
  'supino-inclinado': { kg: 22, reps: 10 },
  'press-militar': { kg: 18, reps: 9 },
  'elevacoes-laterais': { kg: 8, reps: 14 },
  'extensoes-triceps': { kg: 25, reps: 12 },
  'triceps-frances': { kg: 20, reps: 10 },
  'remada-barra': { kg: 55, reps: 8 },
  'puxada-alta': { kg: 50, reps: 10 },
  'remada-sentado': { kg: 45, reps: 12 },
  'rosca-direta': { kg: 25, reps: 10 },
  'rosca-martelo': { kg: 12, reps: 12 },
}

/** Carga máxima por semana (kg), da mais antiga para a mais recente. */
export const EVOLUCAO: Readonly<Record<string, readonly number[]>> = {
  'supino-plano': [50, 52.5, 55, 55, 57.5, 60],
  'supino-inclinado': [18, 20, 20, 22, 22, 22],
  'press-militar': [14, 16, 16, 18, 18, 18],
  'elevacoes-laterais': [6, 6, 8, 8, 8, 8],
  'extensoes-triceps': [20, 20, 22.5, 25, 25, 25],
  'triceps-frances': [15, 17.5, 17.5, 20, 20, 20],
  'remada-barra': [45, 47.5, 50, 52.5, 55, 55],
  'puxada-alta': [40, 42.5, 45, 47.5, 50, 50],
  'remada-sentado': [35, 40, 40, 45, 45, 45],
  'rosca-direta': [20, 20, 22.5, 25, 25, 25],
  'rosca-martelo': [10, 10, 12, 12, 12, 12],
}

export type Medalha = { id: string; nome: string; descricao: string; conquistada: boolean }

export const MEDALHAS: readonly Medalha[] = [
  { id: 'primeiro', nome: 'Primeiro treino', descricao: 'Registaste o teu primeiro treino.', conquistada: true },
  { id: 'cinco', nome: 'Cinco treinos', descricao: 'Cumpriste 5 treinos.', conquistada: false },
  { id: 'quatro-semanas', nome: 'Quatro semanas seguidas', descricao: 'Cumpriste a meta 4 semanas seguidas.', conquistada: false },
  { id: 'semana-perfeita', nome: 'Semana perfeita', descricao: 'Fizeste os 2 treinos da semana.', conquistada: true },
  { id: 'recorde', nome: 'Novo recorde', descricao: 'Bateste um recorde de carga.', conquistada: true },
]

/** Valores de partida da demonstração. */
export const BASE_DEMO = {
  streak: 3,
  xp: 140,
  treinosSemana: 1,
  metaSemana: 2,
}

export const XP_POR_TREINO = 50
