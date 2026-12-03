import { somarDias } from '../lib/datas'

/** O último dia do mês de uma data (AAAA-MM-DD). */
export function ultimoDiaDoMes(iso: string): string {
  const [ano, mes] = iso.split('-').map(Number) as [number, number]
  const seguinte = mes === 12 ? `${String(ano + 1).padStart(4, '0')}-01-01` : `${String(ano).padStart(4, '0')}-${String(mes + 1).padStart(2, '0')}-01`
  return somarDias(seguinte, -1)
}

/** Verifica as datas de um desafio com as mesmas regras do servidor (começa hoje ou até 31 dias depois; dura até 62 dias). Devolve a mensagem do problema, ou null. */
export function problemaNasDatas(hoje: string, inicio: string, fim: string): string | null {
  if (!inicio || !fim) return 'Escolhe o primeiro e o último dia.'
  if (inicio < hoje) return 'O desafio não pode começar no passado.'
  if (inicio > somarDias(hoje, 31)) return 'O desafio tem de começar nos próximos 31 dias.'
  if (fim < inicio) return 'O último dia tem de ser depois do primeiro.'
  if (fim > somarDias(inicio, 61)) return 'O desafio pode durar no máximo 62 dias.'
  return null
}
