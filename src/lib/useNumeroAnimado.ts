import { useEffect, useRef, useState } from 'react'
import { prefereMenosMovimento } from './movimento'

/**
 * Devolve o número a mostrar: quando o valor MUDA (depois do primeiro ecrã), sobe ou desce até lá em vez de saltar.
 * Ao abrir o ecrã mostra logo o valor certo; com «menos movimento» também.
 */
export function useNumeroAnimado(alvo: number, duracaoMs = 600): number {
  const [mostrado, setMostrado] = useState(alvo)
  const atual = useRef(alvo)

  useEffect(() => {
    if (atual.current === alvo) return
    if (prefereMenosMovimento() || typeof requestAnimationFrame !== 'function') {
      atual.current = alvo
      setMostrado(alvo)
      return
    }
    const de = atual.current
    const inicio = performance.now()
    let quadro = 0
    function passo(agora: number) {
      const t = Math.min(1, (agora - inicio) / duracaoMs)
      const suave = 1 - (1 - t) * (1 - t) * (1 - t)
      const valor = Math.round(de + (alvo - de) * suave)
      atual.current = valor
      setMostrado(valor)
      if (t < 1) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [alvo, duracaoMs])

  return mostrado
}
