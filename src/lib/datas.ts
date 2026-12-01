/*
 * Contas com datas no formato "AAAA-MM-DD". Trabalham sempre em UTC puro, por isso o resultado
 * nunca depende do fuso horário ou da mudança de hora do aparelho.
 */

const FORMATO_ISO = /^(\d{4})-(\d{2})-(\d{2})$/

export function eDataIso(texto: string): boolean {
  const m = FORMATO_ISO.exec(texto)
  if (!m) return false
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

function paraUtc(iso: string): number {
  if (!eDataIso(iso)) throw new Error(`Data inválida: "${iso}"`)
  const [ano, mes, dia] = iso.split('-').map(Number) as [number, number, number]
  return Date.UTC(ano, mes - 1, dia)
}

function deUtc(ms: number): string {
  const d = new Date(ms)
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${mm}-${dd}`
}

const MS_POR_DIA = 86_400_000

export function somarDias(iso: string, dias: number): string {
  return deUtc(paraUtc(iso) + dias * MS_POR_DIA)
}

/** Diferença em dias inteiros (b - a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((paraUtc(b) - paraUtc(a)) / MS_POR_DIA)
}

/** 1 = segunda ... 7 = domingo. */
export function diaIsoDaSemana(iso: string): number {
  const d = new Date(paraUtc(iso)).getUTCDay() // 0 = domingo
  return d === 0 ? 7 : d
}

/** A segunda-feira da semana a que a data pertence (as semanas vão de segunda a domingo). */
export function segundaDaSemana(iso: string): string {
  return somarDias(iso, -(diaIsoDaSemana(iso) - 1))
}

const formatadorLisboa = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Lisbon',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** A data de calendário em Lisboa, no formato AAAA-MM-DD (mesmo que o aparelho esteja noutro fuso). */
export function dataIsoLisboa(data: Date): string {
  return formatadorLisboa.format(data)
}
