import { diasEntre, somarDias } from '../lib/datas'
import { calcularRecordes, type Recorde } from '../progresso/recordes'
import { treinosPorSemana, type SemanaDoGrafico } from '../progresso/semanas'
import { calcularStreak, type ResumoStreak } from '../progresso/streak'
import type { PontoHistorico } from '../progresso/tipos'
import { SEMANAS_DE_HISTORICO, type AlunoDemo, type ExercicioDoTreino, type TreinoDemo } from './gerador'

/**
 * Números e avisos para o painel do treinador. Reutiliza as MESMAS regras do resto da app (streak, semanas,
 * recordes), por isso o que o treinador vê é igual ao que o aluno veria. Os avisos descrevem o que os dados
 * mostram e sugerem o que perguntar; nunca afirmam a causa (correlação não é causa).
 */

export type Alerta = {
  tipo: 'atencao' | 'info' | 'positivo'
  area: 'Treino' | 'Força' | 'Sono' | 'Comida'
  texto: string
}

export type AnaliseAluno = {
  streak: ResumoStreak
  semanas: SemanaDoGrafico[]
  /** Média de cumprimento da meta nas últimas 4 semanas completas, de 0 a 100. */
  adesao4: number
  ultimoTreino: string | null
  diasSemTreinar: number | null
  totalTreinos: number
  recordes: Recorde[]
  recordesRecentes: number
  mediaSono14: number
  mediaEnergia14: number
  mediaProteina7: number
  mediaKcal7: number
  alertas: Alerta[]
  precisaAtencao: boolean
}

const media = (valores: readonly number[]) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0)
const um = (n: number) => Math.round(n * 10) / 10

export function volumeDoTreino(t: TreinoDemo): number {
  return t.exercicios.reduce((soma, e) => soma + e.series.reduce((s, x) => s + x.kg * x.reps, 0), 0)
}

export function totalDeSeries(t: TreinoDemo): number {
  return t.exercicios.reduce((soma, e) => soma + e.series.length, 0)
}

/** A melhor série de um exercício: a de maior carga (e, a igualdade, mais repetições). */
export function melhorSerie(e: ExercicioDoTreino): { kg: number; reps: number } {
  return e.series.reduce((m, s) => (s.kg > m.kg || (s.kg === m.kg && s.reps > m.reps) ? s : m), e.series[0]!)
}

/** Um ponto por exercício e por treino (a melhor série), para os gráficos e os recordes. */
export function pontosDeForca(a: AlunoDemo): PontoHistorico[] {
  return a.treinos.flatMap((t) =>
    t.exercicios.map((e) => {
      const m = melhorSerie(e)
      return { exercicioKey: e.chave, data: t.data, pesoKg: m.kg, reps: m.reps }
    }),
  )
}

export function exerciciosDoAluno(a: AlunoDemo): { chave: string; nome: string }[] {
  const vistos = new Map<string, string>()
  for (const t of a.treinos) for (const e of t.exercicios) vistos.set(e.chave, e.nome)
  return [...vistos].map(([chave, nome]) => ({ chave, nome }))
}

export function analisarAluno(a: AlunoDemo, hoje: string): AnaliseAluno {
  const datas = a.treinos.map((t) => t.data).sort()
  const inicio = datas[0] ?? somarDias(hoje, -7 * SEMANAS_DE_HISTORICO)
  const streak = calcularStreak(datas, a.metaSemanal, hoje, inicio)
  const semanas = treinosPorSemana(datas, hoje, SEMANAS_DE_HISTORICO)

  const completas = semanas.filter((s) => !s.emCurso)
  const ultimas4 = completas.slice(-4)
  const adesao4 = Math.round(media(ultimas4.map((s) => Math.min(s.feitos, a.metaSemanal) / a.metaSemanal)) * 100)
  const ultimas3 = completas.slice(-3)
  const adesao3 = Math.round(media(ultimas3.map((s) => Math.min(s.feitos, a.metaSemanal) / a.metaSemanal)) * 100)

  const ultimoTreino = datas.length ? datas[datas.length - 1]! : null
  const diasSemTreinar = ultimoTreino ? diasEntre(ultimoTreino, hoje) : null

  const recordes = calcularRecordes(pontosDeForca(a))
  const limiteRecente = somarDias(hoje, -28)
  const recordesRecentes = recordes.filter((r) => r.data >= limiteRecente).length

  const mediaSono14 = um(media(a.sono.slice(-14).map((s) => s.horas)))
  const mediaEnergia14 = um(media(a.bemEstar.slice(-14).map((s) => s.energia)))
  const comida7 = a.comida.slice(-7)
  const mediaProteina7 = Math.round(media(comida7.map((c) => c.proteina)))
  const mediaKcal7 = Math.round(media(comida7.map((c) => c.kcal)))

  const alertas: Alerta[] = []

  if (adesao3 < 60 && completas.length >= 3) {
    alertas.push({
      tipo: 'atencao',
      area: 'Treino',
      texto: `A adesão desceu: ${adesao3}% da meta nas últimas 3 semanas. Vale a pena perguntar o que mudou.`,
    })
  }
  if (diasSemTreinar !== null && diasSemTreinar >= 7) {
    alertas.push({
      tipo: 'atencao',
      area: 'Treino',
      texto: `Há ${diasSemTreinar} dias sem treinar. Um contacto rápido pode ajudar a voltar.`,
    })
  }
  if (mediaSono14 > 0 && mediaSono14 < 6.5) {
    alertas.push({
      tipo: 'atencao',
      area: 'Sono',
      texto: `Dorme em média ${mediaSono14} h (últimos 14 dias). Menos de 7 h pode custar recuperação; confirma com o aluno.`,
    })
  }
  if (mediaProteina7 > 0 && mediaProteina7 < a.metasComida.proteina * 0.85) {
    alertas.push({
      tipo: 'atencao',
      area: 'Comida',
      texto: `Proteína média de ${mediaProteina7} g na última semana, abaixo da meta de ${a.metasComida.proteina} g.`,
    })
  }

  // Força parada: as 4 últimas vezes com a mesma carga em todos os exercícios principais e nenhum recorde recente.
  const porExercicio = new Map<string, number[]>()
  for (const p of pontosDeForca(a)) {
    const lista = porExercicio.get(p.exercicioKey) ?? []
    lista.push(p.pesoKg)
    porExercicio.set(p.exercicioKey, lista)
  }
  const principais = [...porExercicio.values()].filter((cargas) => cargas.length >= 6)
  const parada =
    principais.length > 0 &&
    recordesRecentes === 0 &&
    principais.every((cargas) => new Set(cargas.slice(-4)).size === 1)
  if (parada) {
    alertas.push({
      tipo: 'info',
      area: 'Força',
      texto: 'A carga está igual há várias semanas e não há recordes recentes. Pode ser altura de mudar o estímulo.',
    })
  }
  if (recordesRecentes >= 2) {
    alertas.push({
      tipo: 'positivo',
      area: 'Força',
      texto: `${recordesRecentes} recordes de carga nas últimas 4 semanas. Boa altura para reconhecer o progresso.`,
    })
  }
  if (adesao4 >= 100 && completas.length >= 4) {
    alertas.push({
      tipo: 'positivo',
      area: 'Treino',
      texto: 'Cumpriu a meta todas as últimas 4 semanas.',
    })
  }

  return {
    streak,
    semanas,
    adesao4,
    ultimoTreino,
    diasSemTreinar,
    totalTreinos: a.treinos.length,
    recordes,
    recordesRecentes,
    mediaSono14,
    mediaEnergia14,
    mediaProteina7,
    mediaKcal7,
    alertas,
    precisaAtencao: alertas.some((x) => x.tipo === 'atencao'),
  }
}
