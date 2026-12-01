import { lerNumero } from '../lib/numeros'
import { GRUPOS, type Grupo, type NovoExercicioProprio } from './tipos'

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

const HOSPEDEIROS_DO_YOUTUBE = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

const ID_DO_YOUTUBE = /^[A-Za-z0-9_-]{11}$/

/**
 * Tira o identificador de um link do YouTube (watch?v=, youtu.be/, shorts/, embed/, live/).
 * Só aceita endereços do próprio YouTube; qualquer outro site é recusado.
 */
export function extrairIdYoutube(texto: string): string | null {
  let bruto = texto.trim()
  if (bruto === '') return null
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(bruto)) bruto = `https://${bruto}`

  let url: URL
  try {
    url = new URL(bruto)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username !== '' || url.password !== '') return null
  const hospedeiro = url.hostname.toLowerCase()
  if (!HOSPEDEIROS_DO_YOUTUBE.has(hospedeiro)) return null

  let id: string | null
  if (hospedeiro === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null
  } else {
    const partes = url.pathname.split('/').filter(Boolean)
    const [primeira, segunda] = partes
    if (primeira === 'watch') id = url.searchParams.get('v')
    else if (primeira === 'embed' || primeira === 'shorts' || primeira === 'live') id = segunda ?? null
    else id = null
  }
  return id !== null && ID_DO_YOUTUBE.test(id) ? id : null
}

/** O formato que a base de dados aceita (e que não coloca cookies enquanto não carregares em "play"). */
export function enderecoDeIncorporacao(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}`
}

export type CamposExercicioProprio = {
  nome: string
  grupo: Grupo | ''
  tempo: boolean
  series: string
  repsMin: string
  repsMax: string
  descanso: string
  video: string
}

export function camposIniciais(): CamposExercicioProprio {
  return { nome: '', grupo: '', tempo: false, series: '3', repsMin: '8', repsMax: '12', descanso: '60', video: '' }
}

export type ErrosExercicioProprio = Partial<Record<keyof CamposExercicioProprio, string>>

export type ResultadoValidacao =
  | { ok: true; valor: NovoExercicioProprio }
  | { ok: false; erros: ErrosExercicioProprio }

/** Os limites são os da base de dados: assim nunca há surpresas ao guardar. */
export function validarExercicioProprio(campos: CamposExercicioProprio): ResultadoValidacao {
  const erros: ErrosExercicioProprio = {}

  const nome = campos.nome.trim().replace(/\s+/g, ' ')
  if (nome.length < 2) erros.nome = 'O nome precisa de pelo menos 2 caracteres.'
  else if (nome.length > 60) erros.nome = 'O nome pode ter no máximo 60 caracteres.'

  if (campos.grupo === '' || !GRUPOS.includes(campos.grupo)) erros.grupo = 'Escolhe o grupo muscular.'

  const inteiro = (texto: string, minimo: number, maximo: number): number | null => {
    const n = lerNumero(texto)
    return Number.isInteger(n) && n >= minimo && n <= maximo ? n : null
  }

  const series = inteiro(campos.series, 1, 10)
  if (series === null) erros.series = 'As séries têm de ser um número inteiro entre 1 e 10.'

  const unidade = campos.tempo ? 'segundos' : 'repetições'
  const repsMin = inteiro(campos.repsMin, 1, 200)
  if (repsMin === null) erros.repsMin = `O mínimo de ${unidade} tem de ser um número inteiro entre 1 e 200.`
  const repsMax = inteiro(campos.repsMax, 1, 200)
  if (repsMax === null) erros.repsMax = `O máximo de ${unidade} tem de ser um número inteiro entre 1 e 200.`
  if (repsMin !== null && repsMax !== null && repsMin > repsMax) {
    erros.repsMax = `O máximo tem de ser igual ou maior do que o mínimo.`
  }

  const descanso = inteiro(campos.descanso, 0, 600)
  if (descanso === null) erros.descanso = 'O descanso tem de ser um número inteiro de segundos entre 0 e 600.'

  let videoUrl: string | null = null
  if (campos.video.trim() !== '') {
    const id = extrairIdYoutube(campos.video)
    if (id === null) erros.video = 'Usa um link do YouTube (youtube.com ou youtu.be) com um vídeo.'
    else videoUrl = enderecoDeIncorporacao(id)
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    valor: {
      nome,
      grupo: campos.grupo as Grupo,
      tempo: campos.tempo,
      videoUrl,
      series: series as number,
      repsMin: repsMin as number,
      repsMax: repsMax as number,
      descansoSeg: descanso as number,
    },
  }
}
