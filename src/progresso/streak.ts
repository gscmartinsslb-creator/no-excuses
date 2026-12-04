import { diaIsoDaSemana, eDataIso, segundaDaSemana, somarDias } from '../lib/datas'

/**
 * Regras do streak (decididas com o utilizador):
 *  - as semanas vão de segunda a domingo;
 *  - a meta é o número de treinos por semana do plano, em QUALQUER dia da semana;
 *  - o streak conta os treinos seguidos desde a última semana falhada;
 *  - uma semana passada falha se acabou com menos treinos do que a meta;
 *  - a primeira semana (a do arranque) nunca falha, para não desmotivar logo;
 *  - a semana em curso só falha quando acaba;
 *  - uma semana de PAUSA (declarada pela pessoa, no máximo uma a cada 8 semanas) congela o streak:
 *    não sobe, não cai, não pede a meta, não conta como semana cumprida e não quebra as semanas seguidas;
 *  - quem muda de plano: cada semana pede os dias do plano que estava ativo na SEGUNDA-FEIRA dessa semana
 *    (mudar a meio da semana só conta a partir da segunda seguinte; o passado não muda).
 */

/** Um plano da pessoa: desde que dia (AAAA-MM-DD, Lisboa) e quantos treinos por semana. */
export type MetaDoPlano = { desde: string; dias: number }

/**
 * A meta de uma semana: os dias do plano mais recente criado até essa segunda-feira (inclusive).
 * Semanas antes do primeiro plano usam o primeiro; sem histórico, a meta atual.
 */
export function metaDaSemana(segunda: string, metas: readonly MetaDoPlano[], metaAtual: number): number {
  if (metas.length === 0) return metaAtual
  const ordenadas = [...metas].sort((a, b) => (a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0))
  let escolhida = ordenadas[0]!
  for (const m of ordenadas) if (m.desde <= segunda) escolhida = m
  return escolhida.dias
}

export type EstadoSemana = 'cumprida' | 'a-tempo' | 'no-limite' | 'perdida'

export type SemanaAtual = {
  /** Segunda-feira da semana. */
  inicio: string
  feitos: number
  meta: number
  faltam: number
  /** Dias em que ainda é possível treinar nesta semana (hoje conta se ainda não treinaste). */
  diasDisponiveis: number
  estado: EstadoSemana
  /** É a semana de arranque: mesmo que falhe a meta, o streak não se perde. */
  protegida: boolean
  /** A pessoa declarou esta semana como pausa: o streak está congelado. */
  pausada: boolean
}

export type ResumoStreak = {
  streak: number
  semanaAtual: SemanaAtual
  /** Semanas em que a meta foi cumprida (incluindo a atual, se já cumprida). */
  semanasCumpridas: number
  /** Semanas cumpridas seguidas, a contar da mais recente. */
  semanasSeguidas: number
}

function validar(entrada: string, nome: string): void {
  if (!eDataIso(entrada)) throw new Error(`${nome} inválida: "${entrada}"`)
}

export function calcularStreak(
  datas: readonly string[],
  meta: number,
  hoje: string,
  inicio: string,
  /** Dias (AAAA-MM-DD) de semanas pausadas; qualquer dia da semana serve. */
  pausas: readonly string[] = [],
  /** Histórico de planos (para a meta de cada semana). Vazio = a meta atual vale para todas. */
  metas: readonly MetaDoPlano[] = [],
): ResumoStreak {
  if (!Number.isInteger(meta) || meta < 1) throw new Error(`Meta semanal inválida: ${meta}`)
  validar(hoje, 'Data de hoje')
  validar(inicio, 'Data de início')
  datas.forEach((d) => validar(d, 'Data de treino'))
  pausas.forEach((d) => validar(d, 'Data de pausa'))
  metas.forEach((m) => {
    validar(m.desde, 'Data do plano')
    if (!Number.isInteger(m.dias) || m.dias < 1) throw new Error(`Meta semanal inválida: ${m.dias}`)
  })
  const metaDe = (segunda: string) => metaDaSemana(segunda, metas, meta)
  const semanasPausadas = new Set(pausas.map((d) => segundaDaSemana(d)))

  // Só contam treinos até hoje, e um por dia.
  const treinos = [...new Set(datas)].filter((d) => d <= hoje).sort()

  const contagemPorSemana = new Map<string, number>()
  for (const d of treinos) {
    const semana = segundaDaSemana(d)
    contagemPorSemana.set(semana, (contagemPorSemana.get(semana) ?? 0) + 1)
  }

  const semanaDeHoje = segundaDaSemana(hoje)
  const primeiraData = treinos[0] !== undefined && treinos[0] < inicio ? treinos[0] : inicio
  const primeiraSemana = segundaDaSemana(primeiraData <= hoje ? primeiraData : hoje)

  let sequencia = 0
  let semanasCumpridas = 0
  const resultadoPassadas: boolean[] = [] // da mais antiga para a mais recente: meta cumprida?

  for (let semana = primeiraSemana; semana < semanaDeHoje; semana = somarDias(semana, 7)) {
    // Semana de pausa: congela tudo (nem sobe, nem cai, nem quebra as semanas seguidas).
    if (semanasPausadas.has(semana)) continue
    const feitos = contagemPorSemana.get(semana) ?? 0
    const cumprida = feitos >= metaDe(semana)
    resultadoPassadas.push(cumprida)
    if (cumprida) {
      semanasCumpridas += 1
      sequencia += feitos
    } else if (semana === primeiraSemana) {
      sequencia += feitos // semana de arranque protegida
    } else {
      sequencia = 0
    }
  }

  const feitosAgora = contagemPorSemana.get(semanaDeHoje) ?? 0
  const metaAgora = metaDe(semanaDeHoje)
  const pausada = semanasPausadas.has(semanaDeHoje)
  const concluida = !pausada && feitosAgora >= metaAgora
  if (concluida) semanasCumpridas += 1
  if (!pausada) sequencia += feitosAgora

  const treinouHoje = treinos.includes(hoje)
  const diasRestantes = 8 - diaIsoDaSemana(hoje) // inclui hoje
  const diasDisponiveis = diasRestantes - (treinouHoje ? 1 : 0)
  const faltam = Math.max(0, metaAgora - feitosAgora)

  let estado: EstadoSemana
  if (concluida) estado = 'cumprida'
  else if (faltam > diasDisponiveis) estado = 'perdida'
  else if (faltam === diasDisponiveis) estado = 'no-limite'
  else estado = 'a-tempo'

  let semanasSeguidas = concluida ? 1 : 0
  for (let i = resultadoPassadas.length - 1; i >= 0 && resultadoPassadas[i]; i--) semanasSeguidas += 1

  return {
    streak: sequencia,
    semanaAtual: {
      inicio: semanaDeHoje,
      feitos: feitosAgora,
      meta: metaAgora,
      faltam,
      diasDisponiveis,
      estado,
      protegida: semanaDeHoje === primeiraSemana,
      pausada,
    },
    semanasCumpridas,
    semanasSeguidas,
  }
}
