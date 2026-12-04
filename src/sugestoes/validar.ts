export const MIN_SUGESTAO = 10
export const MAX_SUGESTAO = 2000

export type TipoDeSugestao = 'sugestao' | 'problema'

/** O que vai para o servidor (e, por email, para o Gmail da app). */
export type NovaSugestao = {
  tipo: TipoDeSugestao
  texto: string
  /** Para perceber um erro: o browser/telemóvel, a versão da app e a largura do ecrã. */
  contexto: { userAgent: string; versao: string; largura: number }
}

/** Mensagem de erro em PT, ou null se o texto serve (contado sem os espaços nas pontas). */
export function validarSugestao(texto: string): string | null {
  const n = texto.trim().length
  if (n < MIN_SUGESTAO) return `Escreve pelo menos ${MIN_SUGESTAO} caracteres.`
  if (n > MAX_SUGESTAO) return `No máximo ${MAX_SUGESTAO} caracteres.`
  return null
}
