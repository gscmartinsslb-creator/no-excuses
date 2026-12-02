import { segundaDaSemana, somarDias } from '../lib/datas'

/** Um mês de calendário: ano e mês de 1 a 12. */
export type Mes = { ano: number; mes: number }

export type CelulaDoCalendario = {
  /** AAAA-MM-DD */
  data: string
  /** Pertence ao mês mostrado (e não aos dias vizinhos que completam as semanas). */
  doMes: boolean
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0')
}

export function mesDaData(iso: string): Mes {
  return { ano: Number(iso.slice(0, 4)), mes: Number(iso.slice(5, 7)) }
}

export function mudarMes({ ano, mes }: Mes, delta: number): Mes {
  const indice = ano * 12 + (mes - 1) + delta
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 }
}

export function compararMeses(a: Mes, b: Mes): number {
  return a.ano * 12 + a.mes - (b.ano * 12 + b.mes)
}

/** As semanas do mês (de segunda a domingo), com os dias vizinhos a completar a primeira e a última. */
export function semanasDoMes({ ano, mes }: Mes): CelulaDoCalendario[][] {
  const primeiro = `${String(ano).padStart(4, '0')}-${doisDigitos(mes)}-01`
  const prefixo = primeiro.slice(0, 7)
  const semanas: CelulaDoCalendario[][] = []
  let inicio = segundaDaSemana(primeiro)
  // Nunca mais de 6 semanas; pára quando a semana já nem toca no mês.
  for (let i = 0; i < 6; i++) {
    const semana: CelulaDoCalendario[] = []
    for (let d = 0; d < 7; d++) {
      const data = somarDias(inicio, d)
      semana.push({ data, doMes: data.startsWith(prefixo) })
    }
    if (!semana.some((c) => c.doMes)) break
    semanas.push(semana)
    inicio = somarDias(inicio, 7)
  }
  return semanas
}

const formatadorMes = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "dezembro de 2026" */
export function nomeDoMes({ ano, mes }: Mes): string {
  return formatadorMes.format(new Date(Date.UTC(ano, mes - 1, 15)))
}

const formatadorDia = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** "quarta-feira, 2 de dezembro" */
export function nomeDoDia(iso: string): string {
  const [ano, mes, dia] = iso.split('-').map(Number) as [number, number, number]
  return formatadorDia.format(new Date(Date.UTC(ano, mes - 1, dia)))
}
