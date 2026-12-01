import { lerNumero } from '../lib/numeros'
import { LIMITES_DAS_METAS } from './metas'
import type { MetasDiarias, NovoAlimento } from './tipos'

type Erros<T> = Partial<Record<keyof T, string>>
type Resultado<V, C> = { ok: true; valor: V } | { ok: false; erros: Erros<C> }

const umaCasa = (n: number) => Math.round(n * 10) / 10

// ---------------------------------------------------------------------------
// Alimento escrito à mão
// ---------------------------------------------------------------------------

export type CamposAlimento = { nome: string; gramas: string; calorias: string; proteina: string }

/** Os limites são os da base de dados: assim nunca há surpresas ao guardar. */
export function validarAlimento(campos: CamposAlimento): Resultado<Omit<NovoAlimento, 'refeicao'>, CamposAlimento> {
  const erros: Erros<CamposAlimento> = {}

  const nome = campos.nome.trim().replace(/\s+/g, ' ')
  if (nome.length < 1) erros.nome = 'Escreve o nome do alimento.'
  else if (nome.length > 80) erros.nome = 'O nome pode ter no máximo 80 caracteres.'

  let gramas: number | null = null
  if (campos.gramas.trim() !== '') {
    const g = lerNumero(campos.gramas)
    if (!(g > 0 && g <= 5000)) erros.gramas = 'As gramas têm de ser um número entre 1 e 5000 (ou deixa em branco).'
    else gramas = umaCasa(g)
  }

  const calorias = lerNumero(campos.calorias)
  if (!(Number.isInteger(calorias) && calorias <= 5000)) {
    erros.calorias = 'As calorias têm de ser um número inteiro entre 0 e 5000.'
  }

  const proteina = lerNumero(campos.proteina)
  if (!(proteina <= 500)) erros.proteina = 'A proteína tem de ser um número entre 0 e 500 gramas.'

  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return { ok: true, valor: { nome, gramas, calorias, proteinaG: umaCasa(proteina) } }
}

/** As gramas de um alimento da tabela (obrigatórias, entre 1 e 5000). null = inválido. */
export function lerGramas(texto: string): number | null {
  const g = lerNumero(texto)
  return g > 0 && g <= 5000 ? umaCasa(g) : null
}

// ---------------------------------------------------------------------------
// Metas
// ---------------------------------------------------------------------------

export type CamposMetas = { calorias: string; proteina: string }

export function validarMetas(campos: CamposMetas): Resultado<MetasDiarias, CamposMetas> {
  const erros: Erros<CamposMetas> = {}
  const { caloriasMin, caloriasMax, proteinaMin, proteinaMax } = LIMITES_DAS_METAS

  const calorias = lerNumero(campos.calorias)
  if (!(Number.isInteger(calorias) && calorias >= caloriasMin && calorias <= caloriasMax)) {
    erros.calorias = `As calorias têm de ser um número inteiro entre ${caloriasMin} e ${caloriasMax}.`
  }
  const proteinaG = lerNumero(campos.proteina)
  if (!(Number.isInteger(proteinaG) && proteinaG >= proteinaMin && proteinaG <= proteinaMax)) {
    erros.proteina = `A proteína tem de ser um número inteiro entre ${proteinaMin} e ${proteinaMax} gramas.`
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return { ok: true, valor: { calorias, proteinaG } }
}

/** 1234.5 -> "1234,5": vírgula decimal, sem zeros a mais. */
export function formatar(n: number): string {
  return String(umaCasa(n)).replace('.', ',')
}
