import { useEffect, useState } from 'react'
import { dataIsoLisboa } from './datas'

/**
 * O "agora" da app. Passa para o dia seguinte sozinho (à meia-noite de Lisboa, ou quando
 * voltas à app depois de a deixares aberta), sem recarregar a página.
 * `fixo` serve para os testes simularem um dia.
 */
export function useHoje(fixo?: Date): Date {
  const [agora, setAgora] = useState<Date>(() => fixo ?? new Date())

  useEffect(() => {
    if (fixo) return
    const atualizar = () => {
      const novo = new Date()
      // Só muda (e só re-renderiza) quando o dia de Lisboa mudou.
      setAgora((anterior) => (dataIsoLisboa(anterior) === dataIsoLisboa(novo) ? anterior : novo))
    }
    const intervalo = window.setInterval(atualizar, 60_000)
    document.addEventListener('visibilitychange', atualizar)
    window.addEventListener('focus', atualizar)
    return () => {
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', atualizar)
      window.removeEventListener('focus', atualizar)
    }
  }, [fixo])

  return agora
}
