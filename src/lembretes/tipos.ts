/** O que a pessoa escolheu para os lembretes (a hora é em minutos desde a meia-noite, hora de Lisboa, de 15 em 15). */
export type ConfigLembretes = {
  /** Num dia de treino do plano, se ainda não registaste o treino. */
  treino: boolean
  /** Quando a meta da semana só se cumpre treinando todos os dias que restam. */
  emRisco: boolean
  minutos: number
}

export const LEMBRETES_POR_OMISSAO: ConfigLembretes = { treino: true, emRisco: true, minutos: 17 * 60 + 30 }

/** O lembrete de ir dormir: ligado ou não, e a hora (minutos desde a meia-noite, hora de Lisboa, de 15 em 15). */
export type ConfigDeitar = { ativo: boolean; minutos: number }

export const DEITAR_POR_OMISSAO: ConfigDeitar = { ativo: false, minutos: 23 * 60 }

/** Um telemóvel (browser) que aceitou notificações. */
export type SubscricaoPush = { endpoint: string; p256dh: string; auth: string }

export type ResultadoDoTeste = { enviadas: number; removidas: number; falhadas: number }

/** 1050 -> "17:30" */
export function minutosParaHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

/** "17:30" -> 1050. null se não for uma hora válida de 15 em 15 minutos. */
export function horaParaMinutos(texto: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(texto.trim())
  if (!m) return null
  const [h, min] = [Number(m[1]), Number(m[2])]
  return h <= 23 && min <= 59 && min % 15 === 0 ? h * 60 + min : null
}