/* Descanso entre séries: tudo o que é cálculo, sem ecrã. Guarda-se a HORA DE FIM (e não um contador),
   para o descanso continuar certo se mudares de app ou o telemóvel adormecer. */

export type Descanso = {
  /** Hora de fim, em milissegundos (como Date.now()). */
  fimEm: number
  /** Duração total em segundos (para a barra de progresso). */
  total: number
}

export const DESCANSO_MAXIMO_SEG = 600
const CHAVE = 'no-excuses:descanso'

type Memoria = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function iniciarDescanso(segundos: number, agora: number): Descanso | null {
  if (!Number.isFinite(segundos) || segundos <= 0) return null
  const total = Math.min(Math.round(segundos), DESCANSO_MAXIMO_SEG)
  return { fimEm: agora + total * 1000, total }
}

export function segundosRestantes(d: Descanso, agora: number): number {
  return Math.max(0, Math.ceil((d.fimEm - agora) / 1000))
}

/** Soma ou tira segundos ao descanso. Devolve null se já não sobrar tempo. Nunca passa dos 10 minutos. */
export function ajustarDescanso(d: Descanso, deltaSeg: number, agora: number): Descanso | null {
  const restante = (d.fimEm - agora) / 1000 + deltaSeg
  if (restante <= 0) return null
  const limitado = Math.min(restante, DESCANSO_MAXIMO_SEG)
  return { fimEm: agora + limitado * 1000, total: Math.max(d.total, Math.ceil(limitado)) }
}

/** "1:05" */
export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.round(segundos))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function lerDescansoGuardado(memoria: Memoria, agora: number): Descanso | null {
  try {
    const bruto = memoria.getItem(CHAVE)
    if (!bruto) return null
    const v: unknown = JSON.parse(bruto)
    if (typeof v !== 'object' || v === null) return null
    const { fimEm, total } = v as Record<string, unknown>
    if (typeof fimEm !== 'number' || typeof total !== 'number') return null
    if (!Number.isFinite(fimEm) || !(total > 0) || total > DESCANSO_MAXIMO_SEG) return null
    // Já passou, ou está demasiado longe (relógio mudado): não vale a pena.
    if (fimEm <= agora || fimEm - agora > DESCANSO_MAXIMO_SEG * 1000) return null
    return { fimEm, total }
  } catch {
    return null
  }
}

export function guardarDescanso(memoria: Memoria, d: Descanso | null): void {
  try {
    if (d) memoria.setItem(CHAVE, JSON.stringify(d))
    else memoria.removeItem(CHAVE)
  } catch {
    // Sem memória disponível (modo privado, cheio): o descanso funciona na mesma, só não sobrevive a recarregar.
  }
}
