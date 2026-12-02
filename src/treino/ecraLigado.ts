import { useEffect } from 'react'

/**
 * Mantém o ecrã ligado enquanto o ecrã onde isto é usado estiver aberto (o telemóvel não adormece entre séries).
 * Usa a "Screen Wake Lock" do browser: onde não existe, não faz nada. Não envia nada para lado nenhum.
 */
export function useEcraLigado(ativo: boolean): void {
  useEffect(() => {
    if (!ativo || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    let sentinela: WakeLockSentinel | null = null
    let cancelado = false

    const pedir = async () => {
      try {
        const s = await navigator.wakeLock.request('screen')
        if (cancelado) await s.release().catch(() => {})
        else sentinela = s
      } catch {
        // O telemóvel recusou (bateria fraca, poupança de energia): segue sem isto.
      }
    }
    // O browser larga o bloqueio quando o ecrã fica escondido: pede-se outra vez ao voltar.
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && (!sentinela || sentinela.released)) void pedir()
    }

    void pedir()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      cancelado = true
      document.removeEventListener('visibilitychange', aoVoltar)
      void sentinela?.release().catch(() => {})
    }
  }, [ativo])
}
