/** A visita guiada aparece uma vez por telemóvel; fica guardada aqui que já foi vista. */
const CHAVE = 'no-excuses:visita-guiada'

/** Pedido para voltar a abrir a visita (o botão em Conquistas). */
export const EVENTO_REABRIR = 'no-excuses:reabrir-visita'

/** Se o telemóvel não deixar guardar (modo privado), assume-se que já foi vista: melhor não incomodar sempre. */
export function visitaJaVista(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return true
  }
}

export function marcarVisitaVista(): void {
  try {
    localStorage.setItem(CHAVE, '1')
  } catch {
    /* sem armazenamento: nada a fazer */
  }
}

export function reabrirVisita(): void {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    /* sem armazenamento: nada a fazer */
  }
  window.dispatchEvent(new Event(EVENTO_REABRIR))
}
