import dados from '../data/alimentos.json'

/** Um alimento da tabela própria. Os valores são aproximados e por 100 g. */
export type Alimento = {
  id: string
  nome: string
  kcal: number
  prot: number
  /** Uma porção habitual, em gramas (para sugerir a quantidade). */
  porcao: number
}

export const ALIMENTOS: readonly Alimento[] = dados

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/**
 * Procura na tabela por nome, sem ligar a acentos nem a maiúsculas. Todas as palavras escritas têm de aparecer.
 * Os nomes que começam pelo que escreveste vêm primeiro. Sem texto, não devolve nada.
 */
export function procurarAlimentos(texto: string, lista: readonly Alimento[] = ALIMENTOS, limite = 8): Alimento[] {
  const palavras = normalizar(texto).split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return []
  const inicio = palavras.join(' ')
  return lista
    .map((a) => ({ a, nome: normalizar(a.nome) }))
    .filter(({ nome }) => palavras.every((p) => nome.includes(p)))
    .sort((x, y) => Number(y.nome.startsWith(inicio)) - Number(x.nome.startsWith(inicio)))
    .slice(0, limite)
    .map(({ a }) => a)
}

/** Calorias (inteiras) e proteína (1 casa decimal) de uma quantidade em gramas. */
export function valoresPara(alimento: Pick<Alimento, 'kcal' | 'prot'>, gramas: number) {
  return {
    calorias: Math.round((alimento.kcal * gramas) / 100),
    proteinaG: Math.round(((alimento.prot * gramas) / 100) * 10) / 10,
  }
}
