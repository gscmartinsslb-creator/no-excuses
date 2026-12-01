import type { DadosCorpo, RespostasOnboarding, Sexo } from '../dados/tipos'
import { diasPadrao } from '../plano/gerador'
import type { DiasPorSemana, DuracaoMin, Equipamento, Nivel, Objetivo } from '../plano/tipos'

export const PASSOS = ['objetivo', 'nivel', 'dias', 'equipamento', 'duracao', 'corpo', 'revisao'] as const
export type Passo = (typeof PASSOS)[number]

/** O que a pessoa já escreveu no questionário (texto, como vem dos campos). */
export type Rascunho = {
  objetivo: Objetivo | null
  nivel: Nivel | null
  diasPorSemana: DiasPorSemana | null
  diasSemana: number[]
  equipamento: Equipamento | null
  duracaoMin: DuracaoMin | null
  corpo: {
    saltar: boolean
    idade: string
    altura: string
    peso: string
    sexo: Sexo | null
    consentimento: boolean
  }
}

export function rascunhoVazio(): Rascunho {
  return {
    objetivo: null,
    nivel: null,
    diasPorSemana: null,
    diasSemana: [],
    equipamento: null,
    duracaoMin: null,
    corpo: { saltar: false, idade: '', altura: '', peso: '', sexo: null, consentimento: false },
  }
}

/** Escolher o número de treinos sugere logo os dias mais comuns. */
export function comDiasPorSemana(rascunho: Rascunho, dias: DiasPorSemana): Rascunho {
  return { ...rascunho, diasPorSemana: dias, diasSemana: diasPadrao(dias) }
}

/** Marca ou desmarca um dia da semana (1 = segunda ... 7 = domingo). */
export function comDiaAlternado(rascunho: Rascunho, dia: number): Rascunho {
  const marcado = rascunho.diasSemana.includes(dia)
  const diasSemana = marcado
    ? rascunho.diasSemana.filter((d) => d !== dia)
    : [...rascunho.diasSemana, dia].sort((a, b) => a - b)
  return { ...rascunho, diasSemana }
}

/** Aceita vírgula ou ponto decimal ("80,5"). Devolve NaN se não for um número simples. */
export function lerNumero(texto: string): number {
  const limpo = texto.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN
}

export type ErrosCorpo = Partial<Record<'idade' | 'altura' | 'peso' | 'sexo' | 'consentimento', string>>

export function validarCorpo(corpo: Rascunho['corpo']): ErrosCorpo {
  if (corpo.saltar) return {}
  const erros: ErrosCorpo = {}

  const idade = lerNumero(corpo.idade)
  if (corpo.idade.trim() === '') erros.idade = 'Escreve a tua idade.'
  else if (!Number.isInteger(idade) || idade < 16 || idade > 100) erros.idade = 'A idade tem de ser um número entre 16 e 100.'

  const altura = lerNumero(corpo.altura)
  if (corpo.altura.trim() === '') erros.altura = 'Escreve a tua altura em centímetros.'
  else if (!Number.isInteger(altura) || altura < 120 || altura > 230) erros.altura = 'A altura tem de estar entre 120 e 230 cm.'

  const peso = lerNumero(corpo.peso)
  if (corpo.peso.trim() === '') erros.peso = 'Escreve o teu peso em quilogramas.'
  else if (Number.isNaN(peso) || peso < 30 || peso > 300) erros.peso = 'O peso tem de estar entre 30 e 300 kg.'

  if (corpo.sexo === null) erros.sexo = 'Escolhe uma opção.'
  if (!corpo.consentimento) erros.consentimento = 'Para guardar estes dados, tens de dar o teu consentimento.'
  return erros
}

/** A mensagem de erro do passo, ou null se a pessoa já pode avançar. */
export function validarPasso(passo: Passo, r: Rascunho): string | null {
  switch (passo) {
    case 'objetivo':
      return r.objetivo === null ? 'Escolhe um objetivo para continuar.' : null
    case 'nivel':
      return r.nivel === null ? 'Escolhe o teu nível para continuar.' : null
    case 'dias':
      if (r.diasPorSemana === null) return 'Escolhe quantos treinos queres fazer por semana.'
      if (r.diasSemana.length !== r.diasPorSemana) {
        return `Escolhe exatamente ${r.diasPorSemana} dias da semana (escolheste ${r.diasSemana.length}).`
      }
      return null
    case 'equipamento':
      return r.equipamento === null ? 'Escolhe onde vais treinar para continuar.' : null
    case 'duracao':
      return r.duracaoMin === null ? 'Escolhe quanto tempo tens por treino.' : null
    case 'corpo':
      return Object.keys(validarCorpo(r.corpo)).length > 0 ? 'Preenche os campos assinalados ou salta este passo.' : null
    case 'revisao':
      return null
  }
}

/** Primeiro passo ainda por resolver; usado para recusar saltar passos. */
export function primeiroPassoIncompleto(r: Rascunho): Passo | null {
  return PASSOS.find((p) => validarPasso(p, r) !== null) ?? null
}

/** Converte o rascunho em respostas finais. Lança um erro se algo estiver por preencher. */
export function completar(r: Rascunho): RespostasOnboarding {
  const incompleto = primeiroPassoIncompleto(r)
  if (incompleto) throw new Error(`O questionário está incompleto (passo "${incompleto}").`)
  if (!r.objetivo || !r.nivel || !r.diasPorSemana || !r.equipamento || !r.duracaoMin) {
    throw new Error('O questionário está incompleto.')
  }

  let corpo: DadosCorpo | null = null
  if (!r.corpo.saltar && r.corpo.sexo) {
    corpo = {
      idade: lerNumero(r.corpo.idade),
      alturaCm: lerNumero(r.corpo.altura),
      pesoKg: Math.round(lerNumero(r.corpo.peso) * 10) / 10,
      sexo: r.corpo.sexo,
    }
  }

  return {
    objetivo: r.objetivo,
    nivel: r.nivel,
    diasPorSemana: r.diasPorSemana,
    diasSemana: [...r.diasSemana].sort((a, b) => a - b),
    equipamento: r.equipamento,
    duracaoMin: r.duracaoMin,
    corpo,
  }
}
