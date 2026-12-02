import type { PontoDoGrafico } from '../components/ProgressChart'
import type { Acesso, RegistoCorpo, RegistoSono } from './tipos'

const MS_POR_DIA = 24 * 60 * 60 * 1000

function minutosDoDia(hora: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hora)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}

/** Minutos entre deitar e acordar (passa a meia-noite se for preciso). Igual à regra da base de dados: 30 min a 18 h. */
export function minutosDeSono(deitou: string, acordou: string): number | null {
  const a = minutosDoDia(deitou)
  const b = minutosDoDia(acordou)
  if (a === null || b === null) return null
  const minutos = (b - a + 1440) % 1440
  return minutos >= 30 && minutos <= 1080 ? minutos : null
}

const numeroPt = (n: number) => String(n).replace('.', ',')
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

function maisRecentes<T extends { data: string }>(registos: readonly T[], max: number): T[] {
  return [...registos].sort((a, b) => a.data.localeCompare(b.data)).slice(-max)
}

/** Os últimos `max` pesos, do mais antigo para o mais recente (a ordem do gráfico). */
export function pontosDePeso(registos: readonly RegistoCorpo[], max = 30): PontoDoGrafico[] {
  return maisRecentes(registos, max).map((r) => ({ data: r.data, valor: r.pesoKg }))
}

/** As últimas `max` noites, em horas com uma casa decimal. */
export function pontosDeSono(registos: readonly RegistoSono[], max = 30): PontoDoGrafico[] {
  return maisRecentes(registos, max).map((r) => ({ data: r.data, valor: Math.round(r.minutos / 6) / 10 }))
}

/** Frase para leitores de ecrã e legenda: "Peso: de 78,8 kg (01/12) para 78,4 kg (02/12)." */
export function descricaoDoGrafico(nome: 'Peso' | 'Sono', unidade: 'kg' | 'h', pontos: readonly PontoDoGrafico[]): string {
  const primeiro = pontos[0]
  const ultimo = pontos[pontos.length - 1]
  if (!primeiro || !ultimo || pontos.length < 2) return ''
  return `${nome}: de ${numeroPt(primeiro.valor)} ${unidade} (${ddmm(primeiro.data)}) para ${numeroPt(ultimo.valor)} ${unidade} (${ddmm(ultimo.data)}).`
}

/** "2 dez" a partir de AAAA-MM-DD (sem mexer em fusos horários). */
export function formatarDia(data: string): string {
  return new Date(`${data}T12:00:00Z`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** "7 h 30 min", "8 h", "45 min". */
export function formatarDuracao(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = Math.round(minutos % 60)
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** A média do sono nos últimos `dias` dias (contando hoje), ou null se não há registos nesse período. */
export function mediaDeSono(registos: readonly RegistoSono[], hoje: string, dias = 7): number | null {
  const fim = Date.parse(`${hoje}T00:00:00Z`)
  const doPeriodo = registos.filter((r) => {
    const atras = Math.round((fim - Date.parse(`${r.data}T00:00:00Z`)) / MS_POR_DIA)
    return atras >= 0 && atras < dias
  })
  if (doPeriodo.length === 0) return null
  return Math.round(doPeriodo.reduce((soma, r) => soma + r.minutos, 0) / doPeriodo.length)
}

/** Quantos dias faltam para acabar o teste grátis (conta o dia em curso; nunca negativo). */
export function diasDeTeste(testeAte: string, agora: Date): number {
  const restante = Date.parse(testeAte) - agora.getTime()
  return restante <= 0 ? 0 : Math.ceil(restante / MS_POR_DIA)
}

export type AvisoDeTeste = { estado: 'em-teste' | 'terminado' | 'bloqueado'; texto: string }

/**
 * O aviso das abas de bem-estar:
 *  - em teste: "Teste grátis: faltam N dias";
 *  - terminado mas o pagamento ainda não existe: continua tudo aberto, a pessoa fica a saber;
 *  - bloqueado: o interruptor está ligado e o teste acabou (só ler e apagar).
 */
export function avisoDeTeste(acesso: Acesso, agora: Date): AvisoDeTeste {
  const dias = diasDeTeste(acesso.testeAte, agora)
  if (dias > 0) {
    return { estado: 'em-teste', texto: `Teste grátis: ${dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}.` }
  }
  if (acesso.temAcesso) {
    return { estado: 'terminado', texto: 'O teste grátis de 7 dias terminou. Por agora continuas com acesso livre.' }
  }
  return { estado: 'bloqueado', texto: 'O teste grátis terminou. Podes ver e apagar os teus registos, mas não acrescentar novos.' }
}

function lerNumero(texto: string, minimo: number, maximo: number): number | null {
  const limpo = texto.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d)?$/.test(limpo)) return null
  const n = Number(limpo)
  return n >= minimo && n <= maximo ? n : null
}

/** "78,4" ou "78.4" (25 a 400 kg, uma casa decimal). */
export function lerPeso(texto: string): number | null {
  return lerNumero(texto, 25, 400)
}

/** Cintura é opcional: vazio dá `null` com sucesso (`'vazio'`); algo inválido dá `'invalido'`. */
export function lerCintura(texto: string): number | null | 'invalido' {
  if (texto.trim() === '') return null
  return lerNumero(texto, 30, 250) ?? 'invalido'
}
