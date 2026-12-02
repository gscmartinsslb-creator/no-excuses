import type { RegistoDiario, RegistoSono } from './tipos'

/** Mínimo de dias em cada grupo para comparar (com menos, qualquer diferença é ruído). */
export const MINIMO_DE_DIAS = 4

/** Noite curta: menos de 7 horas. */
export const SONO_CURTO_MIN = 7 * 60

export type Padrao = { id: 'energia-treino' | 'humor-treino' | 'energia-sono'; titulo: string; texto: string }

export type ResultadoDePadroes = {
  padroes: Padrao[]
  /** Quando ainda não há dados para comparar nada, o que falta registar. */
  falta: string | null
}

const decimal = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',')
const media = (valores: readonly number[]) => valores.reduce((a, b) => a + b, 0) / valores.length

/** Os grupos têm sempre pelo menos MINIMO_DE_DIAS (4), por isso é sempre plural. */
function dias(n: number): string {
  return `${n} dias`
}

/** "parecida" se a diferença for pequena, senão "mais alta"/"mais baixa". */
function comparar(a: number, b: number): 'parecida' | 'mais alta' | 'mais baixa' {
  const d = a - b
  if (Math.abs(d) < 0.3) return 'parecida'
  return d > 0 ? 'mais alta' : 'mais baixa'
}

function frase(nome: string, contexto: [string, number[]], outro: [string, number[]]): string {
  const [nomeA, a] = contexto
  const [nomeB, b] = outro
  const mA = media(a)
  const mB = media(b)
  const resultado = comparar(mA, mB)
  const base = `${nome} média ${nomeA}: ${decimal(mA)} de 5 (${dias(a.length)}). ${nomeB}: ${decimal(mB)} de 5 (${dias(b.length)}).`
  return resultado === 'parecida'
    ? `${base} É parecida nos dois casos.`
    : `${base} É ${resultado} ${nomeA}.`
}

/**
 * Compara as tuas médias de energia e humor em dias com e sem treino, e a energia depois de noites longas e curtas.
 * Só mostra uma comparação quando cada grupo tem pelo menos MINIMO_DE_DIAS dias. É descritivo, não prova causa e efeito.
 */
export function calcularPadroes(
  sono: readonly RegistoSono[],
  diario: readonly RegistoDiario[],
  datasDeTreino: readonly string[],
): ResultadoDePadroes {
  const treinou = new Set(datasDeTreino)
  const padroes: Padrao[] = []

  const comTreino = diario.filter((d) => treinou.has(d.data))
  const semTreino = diario.filter((d) => !treinou.has(d.data))
  if (comTreino.length >= MINIMO_DE_DIAS && semTreino.length >= MINIMO_DE_DIAS) {
    padroes.push({
      id: 'energia-treino',
      titulo: 'Energia e treino',
      texto: frase('A tua energia', ['nos dias de treino', comTreino.map((d) => d.energia)], ['Nos outros dias', semTreino.map((d) => d.energia)]),
    })
    padroes.push({
      id: 'humor-treino',
      titulo: 'Humor e treino',
      texto: frase('O teu humor', ['nos dias de treino', comTreino.map((d) => d.humor)], ['Nos outros dias', semTreino.map((d) => d.humor)]),
    })
  }

  // A noite registada no dia D é a que antecede o dia D: junta-se com a energia escrita no diário desse dia.
  const energiaPorDia = new Map(diario.map((d) => [d.data, d.energia]))
  const parelhas = sono.flatMap((s) => {
    const energia = energiaPorDia.get(s.data)
    return energia === undefined ? [] : [{ minutos: s.minutos, energia }]
  })
  const longas = parelhas.filter((p) => p.minutos >= SONO_CURTO_MIN)
  const curtas = parelhas.filter((p) => p.minutos < SONO_CURTO_MIN)
  if (longas.length >= MINIMO_DE_DIAS && curtas.length >= MINIMO_DE_DIAS) {
    padroes.push({
      id: 'energia-sono',
      titulo: 'Energia e sono',
      texto: frase('A tua energia', ['depois de dormires 7 horas ou mais', longas.map((p) => p.energia)], ['Depois de noites mais curtas', curtas.map((p) => p.energia)]),
    })
  }

  let falta: string | null = null
  if (padroes.length === 0) {
    falta = `Ainda não há dados para comparar. Escreve no diário durante uns dias, com treinos e dias sem treino, e regista o sono: precisamos de pelo menos ${MINIMO_DE_DIAS} dias de cada tipo.`
  }
  return { padroes, falta }
}
