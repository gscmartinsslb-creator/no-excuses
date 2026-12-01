/** Dias da semana em português, na ordem em que a semana decorre (segunda a domingo). */
export const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'] as const

export type Dia = (typeof DIAS)[number]

const formatadorDia = new Intl.DateTimeFormat('pt-PT', {
  weekday: 'long',
  timeZone: 'Europe/Lisbon',
})

/** Dia da semana de uma data, sempre à hora de Lisboa (não depende do fuso do telemóvel). */
export function chaveDia(data: Date): Dia {
  const nome = formatadorDia.format(data).replace('-feira', '').toLowerCase()
  const dia = DIAS.find((d) => d === nome)
  if (!dia) {
    throw new Error(`Dia da semana desconhecido: "${nome}"`)
  }
  return dia
}

/** "terça" -> "Terça-feira", "sábado" -> "Sábado". */
export function nomeCompleto(dia: Dia): string {
  const base = dia.charAt(0).toUpperCase() + dia.slice(1)
  return dia === 'sábado' || dia === 'domingo' ? base : `${base}-feira`
}

/** Próximo dia (a partir de amanhã) em que `temTreino` é verdadeiro. */
export function proximoDia(dia: Dia, temTreino: (d: Dia) => boolean): Dia | null {
  const inicio = DIAS.indexOf(dia)
  for (let passo = 1; passo <= 7; passo++) {
    const candidato = DIAS[(inicio + passo) % 7]
    if (candidato && temTreino(candidato)) {
      return candidato
    }
  }
  return null
}
