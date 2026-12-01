export type Medalha = {
  id: 'primeiro' | 'cinco' | 'semana-perfeita' | 'quatro-semanas'
  nome: string
  descricao: string
  conquistada: boolean
}

type Entrada = {
  treinos: number
  semanasCumpridas: number
  semanasSeguidas: number
}

/** As medalhas calculam-se a partir dos treinos; nunca se guardam. */
export function calcularMedalhas({ treinos, semanasCumpridas, semanasSeguidas }: Entrada): Medalha[] {
  return [
    { id: 'primeiro', nome: 'Primeiro treino', descricao: 'Registaste o teu primeiro treino.', conquistada: treinos >= 1 },
    { id: 'cinco', nome: 'Cinco treinos', descricao: 'Cumpriste 5 treinos.', conquistada: treinos >= 5 },
    {
      id: 'semana-perfeita',
      nome: 'Semana perfeita',
      descricao: 'Cumpriste a meta de treinos de uma semana.',
      conquistada: semanasCumpridas >= 1,
    },
    {
      id: 'quatro-semanas',
      nome: 'Quatro semanas seguidas',
      descricao: 'Cumpriste a meta 4 semanas seguidas.',
      conquistada: semanasSeguidas >= 4,
    },
  ]
}
