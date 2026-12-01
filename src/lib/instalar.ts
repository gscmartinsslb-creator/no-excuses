import { useEffect, useState } from 'react'

/** O evento do Chrome que permite mostrar a janela "Instalar app" quando nós quisermos. */
type EventoDeInstalacao = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let guardado: EventoDeInstalacao | null = null
let instaladaAgora = false
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

/** A app já está aberta como app instalada (ecrã inteiro), e não num separador do browser. */
export function emModoApp(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * Tem de correr logo no arranque: o Chrome só avisa UMA vez (e cedo) que a app é instalável.
 * Se esperássemos pelo ecrã de Conquistas, o aviso já tinha passado.
 */
export function iniciarCapturaDeInstalacao(alvo: Window = window): void {
  alvo.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // não deixa o Chrome mostrar a sua própria faixa: mostramos o nosso botão
    guardado = e as EventoDeInstalacao
    avisar()
  })
  alvo.addEventListener('appinstalled', () => {
    guardado = null
    instaladaAgora = true
    avisar()
  })
}

/** Só para os testes: volta ao estado inicial. */
export function reporInstalacaoParaTestes(): void {
  guardado = null
  instaladaAgora = false
  ouvintes.clear()
}

export type EstadoDeInstalacao = 'instalada' | 'pode-instalar' | 'manual'

/**
 * - "instalada": já está instalada (ou acabou de ser);
 * - "pode-instalar": o browser deixa instalar com um toque (botão);
 * - "manual": o browser não ofereceu a instalação (outro browser, separador anónimo, já instalada noutro sítio):
 *   explica-se onde fica no menu.
 */
export function useInstalacao(): { estado: EstadoDeInstalacao; instalar: () => Promise<'aceite' | 'recusado' | 'indisponivel'> } {
  const [, forcar] = useState(0)
  useEffect(() => {
    const atualizar = () => forcar((n) => n + 1)
    ouvintes.add(atualizar)
    return () => void ouvintes.delete(atualizar)
  }, [])

  const estado: EstadoDeInstalacao = instaladaAgora || emModoApp() ? 'instalada' : guardado ? 'pode-instalar' : 'manual'

  async function instalar() {
    const evento = guardado
    if (!evento) return 'indisponivel' as const
    guardado = null // o evento só pode ser usado uma vez
    avisar()
    await evento.prompt()
    const { outcome } = await evento.userChoice
    return outcome === 'accepted' ? ('aceite' as const) : ('recusado' as const)
  }

  return { estado, instalar }
}
