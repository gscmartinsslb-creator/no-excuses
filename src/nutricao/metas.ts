import type { BaseDasMetas, MetasDiarias } from './tipos'

type Objetivo = NonNullable<BaseDasMetas['objetivo']>

/** Ajuste às calorias de manutenção: ganhar músculo pede um pouco mais, perder gordura pede menos. */
const AJUSTE_CALORICO: Readonly<Record<Objetivo, number>> = {
  musculo: 1.1,
  'perder-gordura': 0.8,
  forca: 1.05,
  saude: 1,
}

/** Gramas de proteína por quilo de peso (dentro do intervalo habitual de 1,4 a 2,2). */
const PROTEINA_POR_KG: Readonly<Record<Objetivo, number>> = {
  musculo: 1.8,
  'perder-gordura': 2,
  forca: 1.8,
  saude: 1.4,
}

/** Mínimos de segurança: nunca sugerimos menos do que isto. */
const MINIMO_CALORIAS = { masculino: 1500, feminino: 1200 } as const

const arredondar = (valor: number, passo: number) => Math.round(valor / passo) * passo

/**
 * Metas sugeridas. Metabolismo basal pela fórmula Mifflin-St Jeor, vezes um fator de atividade pelos
 * dias de treino por semana (1,2 sem treino, +0,0875 por dia: 2 dias = 1,375; 4 = 1,55; 6 = 1,725).
 * É uma ESTIMATIVA: a pessoa pode (e deve) ajustar. Devolve null se faltarem dados do corpo.
 */
export function calcularMetas(base: BaseDasMetas, diasDeTreino: number): MetasDiarias | null {
  if (!base.corpo) return null
  const { idade, alturaCm, pesoKg, sexo } = base.corpo
  const objetivo: Objetivo = base.objetivo ?? 'saude'
  const dias = Math.min(7, Math.max(0, diasDeTreino))

  const basal = 10 * pesoKg + 6.25 * alturaCm - 5 * idade + (sexo === 'masculino' ? 5 : -161)
  const manutencao = basal * (1.2 + 0.0875 * dias)
  const calorias = Math.max(MINIMO_CALORIAS[sexo], arredondar(manutencao * AJUSTE_CALORICO[objetivo], 50))
  const proteinaG = arredondar(pesoKg * PROTEINA_POR_KG[objetivo], 5)

  return { calorias, proteinaG }
}

/** Os limites que a base de dados aceita (para validar o que a pessoa escreve). */
export const LIMITES_DAS_METAS = { caloriasMin: 1000, caloriasMax: 6000, proteinaMin: 20, proteinaMax: 400 } as const
