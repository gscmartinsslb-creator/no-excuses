import { Timer } from 'lucide-react'
import { useEffect } from 'react'
import { useDescanso } from './contexto'
import { formatarRelogio } from './descanso'

/** A barra do descanso: fica por cima dos separadores em todos os ecrãs enquanto o descanso corre. */
export function TemporizadorDescanso() {
  const { descanso, restante, terminou, ajustar, saltar } = useDescanso()
  const visivel = descanso !== null || terminou

  // Dá espaço ao fundo da página para a barra não tapar o fim do conteúdo.
  useEffect(() => {
    if (!visivel) return
    document.body.dataset.descanso = 'ativo'
    return () => {
      delete document.body.dataset.descanso
    }
  }, [visivel])

  if (!visivel) return null

  if (!descanso) {
    return (
      <section className="descanso descanso--fim" aria-label="Descanso entre séries">
        <p className="descanso-fim" role="status">
          <Timer size={20} aria-hidden="true" /> Descanso terminado. Próxima série!
        </p>
        <button type="button" className="btn btn--pequeno" onClick={saltar}>
          Fechar
        </button>
      </section>
    )
  }

  const feito = Math.min(100, Math.max(0, (1 - restante / descanso.total) * 100))
  return (
    <section className="descanso" aria-label="Descanso entre séries">
      <div className="descanso-linha">
        <span className="descanso-etiqueta">
          <Timer size={18} aria-hidden="true" /> Descanso
        </span>
        <span className="descanso-tempo" role="timer">
          {formatarRelogio(restante)}
        </span>
      </div>
      <div className="descanso-barra" aria-hidden="true">
        <div className="descanso-barra-cheia" style={{ width: `${feito}%` }} />
      </div>
      <div className="descanso-botoes">
        <button type="button" className="btn btn--pequeno" onClick={() => ajustar(-15)} aria-label="Menos 15 segundos">
          −15 s
        </button>
        <button type="button" className="btn btn--pequeno" onClick={() => ajustar(15)} aria-label="Mais 15 segundos">
          +15 s
        </button>
        <button type="button" className="btn btn--pequeno" onClick={saltar}>
          Saltar
        </button>
      </div>
    </section>
  )
}
