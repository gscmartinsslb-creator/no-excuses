import { WifiOff } from 'lucide-react'
import { useSemLigacao } from '../dados/DadosComCache'

/** Aparece quando a app está a mostrar os últimos dados guardados em vez dos da internet. */
export function AvisoSemLigacao() {
  const semLigacao = useSemLigacao()
  if (!semLigacao) return null
  return (
    <div className="aviso-sem-ligacao" role="status">
      <WifiOff size={18} aria-hidden="true" />
      <span>Sem ligação: estás a ver os últimos dados guardados. Para registar é preciso internet.</span>
      <button type="button" className="btn btn--ghost" onClick={() => window.location.reload()}>
        Atualizar
      </button>
    </div>
  )
}
