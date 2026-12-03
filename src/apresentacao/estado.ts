/** A página de apresentação aparece uma vez por telemóvel, antes de se entrar. Depois vai direto ao ecrã de entrada. */
const CHAVE = 'no-excuses:apresentacao'

/** Se o telemóvel não deixar guardar (modo privado), assume-se que já foi vista: melhor não incomodar sempre. */
export function apresentacaoJaVista(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return true
  }
}

export function marcarApresentacaoVista(): void {
  try {
    localStorage.setItem(CHAVE, '1')
  } catch {
    /* sem armazenamento: nada a fazer */
  }
}
