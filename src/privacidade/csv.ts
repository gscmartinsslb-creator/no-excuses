import { exercicioPorKey } from '../plano/biblioteca'

/* Os treinos em CSV (abre no Excel ou em folhas de cálculo). Vem da mesma exportação que o ficheiro JSON,
   por isso inclui exatamente o que já é teu. */

type Linha = Record<string, unknown>

const texto = (v: unknown): string => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v))
const lista = (v: unknown): Linha[] =>
  Array.isArray(v) ? v.filter((x): x is Linha => typeof x === 'object' && x !== null) : []

/** Escapa um campo e impede que o Excel o trate como fórmula (=, +, -, @ no início). */
export function campoCsv(valor: string): string {
  let v = valor
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v
  return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
}

const numero = (n: number): string => String(n).replace('.', ',')

/** Recebe o texto do JSON exportado e devolve o CSV (separador ";", decimais com vírgula, UTF-8 com BOM). */
export function treinosEmCsv(exportacao: string): string {
  const dados = JSON.parse(exportacao) as Linha
  const treinos = new Map(lista(dados.treinos).map((t) => [texto(t.id), t]))
  const proprios = new Map(lista(dados.exercicios_proprios).map((p) => ['u:' + texto(p.id), texto(p.name)]))
  const nome = (key: string): string => proprios.get(key) ?? exercicioPorKey(key)?.nome ?? key

  const linhas = lista(dados.series)
    .map((s) => {
      const t = treinos.get(texto(s.workout_id))
      return {
        data: texto(t?.workout_date),
        treino: texto(t?.plan_day),
        exercicio: nome(texto(s.exercise_key)),
        serie: Number(s.set_number),
        carga: Number(s.weight_kg),
        reps: Number(s.reps),
      }
    })
    .sort((a, b) => a.data.localeCompare(b.data) || a.exercicio.localeCompare(b.exercicio) || a.serie - b.serie)

  const cabecalho = ['Data', 'Treino', 'Exercício', 'Série', 'Carga (kg)', 'Repetições ou segundos']
  const corpo = linhas.map((l) =>
    [l.data, l.treino, l.exercicio, numero(l.serie), numero(l.carga), numero(l.reps)].map(campoCsv).join(';'),
  )
  return '﻿' + [cabecalho.join(';'), ...corpo].join('\r\n') + '\r\n'
}
