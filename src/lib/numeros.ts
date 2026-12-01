/** Aceita vírgula ou ponto decimal ("80,5"). Devolve NaN se não for um número simples e positivo. */
export function lerNumero(texto: string): number {
  const limpo = texto.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN
}
