import { lerNumero } from '../lib/numeros'
import { GRUPOS, type Grupo, type NovoExercicioProprio, type ParametrosExercicio } from './tipos'

export const NOMES_DOS_GRUPOS: Readonly<Record<Grupo, string>> = {
  peito: 'Peito',
  costas: 'Costas',
  ombros: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  quadriceps: 'Quadríceps',
  posterior: 'Posterior da coxa',
  gluteos: 'Glúteos',
  gemeos: 'Gémeos',
  core: 'Abdominais e core',
}

export type CamposExercicioProprio = {
  nome: string
  grupo: Grupo | ''
  tempo: boolean
  series: string
  repsMin: string
  repsMax: string
  descanso: string
}

export function camposIniciais(): CamposExercicioProprio {
  return { nome: '', grupo: '', tempo: false, series: '3', repsMin: '8', repsMax: '12', descanso: '60' }
}

export type ErrosExercicioProprio = Partial<Record<keyof CamposExercicioProprio, string>>

export type ResultadoValidacao =
  | { ok: true; valor: NovoExercicioProprio }
  | { ok: false; erros: ErrosExercicioProprio }

/** As séries, repetições (ou segundos) e descanso, como texto escrito pela pessoa. */
export type CamposParametros = Pick<CamposExercicioProprio, 'series' | 'repsMin' | 'repsMax' | 'descanso'>

export type ErrosParametros = Partial<Record<keyof CamposParametros, string>>

export type ResultadoParametros =
  | { ok: true; valor: ParametrosExercicio }
  | { ok: false; erros: ErrosParametros }

/** Os limites são os da base de dados: assim nunca há surpresas ao guardar. */
export function validarParametros(campos: CamposParametros, tempo: boolean): ResultadoParametros {
  const erros: ErrosParametros = {}

  const inteiro = (texto: string, minimo: number, maximo: number): number | null => {
    const n = lerNumero(texto)
    return Number.isInteger(n) && n >= minimo && n <= maximo ? n : null
  }

  const series = inteiro(campos.series, 1, 10)
  if (series === null) erros.series = 'As séries têm de ser um número inteiro entre 1 e 10.'

  const unidade = tempo ? 'segundos' : 'repetições'
  const repsMin = inteiro(campos.repsMin, 1, 200)
  if (repsMin === null) erros.repsMin = `O mínimo de ${unidade} tem de ser um número inteiro entre 1 e 200.`
  const repsMax = inteiro(campos.repsMax, 1, 200)
  if (repsMax === null) erros.repsMax = `O máximo de ${unidade} tem de ser um número inteiro entre 1 e 200.`
  if (repsMin !== null && repsMax !== null && repsMin > repsMax) {
    erros.repsMax = `O máximo tem de ser igual ou maior do que o mínimo.`
  }

  const descanso = inteiro(campos.descanso, 0, 600)
  if (descanso === null) erros.descanso = 'O descanso tem de ser um número inteiro de segundos entre 0 e 600.'

  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    valor: {
      series: series as number,
      repsMin: repsMin as number,
      repsMax: repsMax as number,
      descansoSeg: descanso as number,
    },
  }
}

export function validarExercicioProprio(campos: CamposExercicioProprio): ResultadoValidacao {
  const erros: ErrosExercicioProprio = {}

  const nome = campos.nome.trim().replace(/\s+/g, ' ')
  if (nome.length < 2) erros.nome = 'O nome precisa de pelo menos 2 caracteres.'
  else if (nome.length > 60) erros.nome = 'O nome pode ter no máximo 60 caracteres.'

  if (campos.grupo === '' || !GRUPOS.includes(campos.grupo)) erros.grupo = 'Escolhe o grupo muscular.'

  const parametros = validarParametros(campos, campos.tempo)
  if (!parametros.ok) Object.assign(erros, parametros.erros)

  if (Object.keys(erros).length > 0 || !parametros.ok) return { ok: false, erros }
  return {
    ok: true,
    valor: {
      nome,
      grupo: campos.grupo as Grupo,
      tempo: campos.tempo,
      ...parametros.valor,
    },
  }
}

/** Valores por omissão ao juntar um exercício da biblioteca: compostos mais pesados, isolamento mais leve, tempo em segundos. */
export function parametrosPorOmissao(e: { composto: boolean; tempo: boolean }): CamposParametros {
  if (e.tempo) return { series: '3', repsMin: '30', repsMax: '45', descanso: '45' }
  if (e.composto) return { series: '3', repsMin: '8', repsMax: '10', descanso: '90' }
  return { series: '3', repsMin: '10', repsMax: '15', descanso: '60' }
}
