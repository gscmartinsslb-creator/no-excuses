/** A pessoa pediu ao telemóvel para reduzir os movimentos (animações): respeitamos. */
export function prefereMenosMovimento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}
