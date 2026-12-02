import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EVENTO_REABRIR, marcarVisitaVista, visitaJaVista } from './estado'
import { PASSOS } from './passos'

/**
 * A primeira vez que alguém entra na app: seis passos, um por separador. Cada passo leva ao ecrã
 * que explica e põe o separador em destaque (via `data-visita` no <body>, ver index.css).
 * "Saltar" ou chegar ao fim guarda que já foi vista; em Conquistas pode voltar a abrir-se.
 */
export function VisitaGuiada() {
  const navegar = useNavigate()
  const [aberta, setAberta] = useState(() => !visitaJaVista())
  const [indice, setIndice] = useState(0)
  const botaoPrincipal = useRef<HTMLButtonElement>(null)
  const passo = PASSOS[indice]

  useEffect(() => {
    const abrir = () => {
      setIndice(0)
      setAberta(true)
    }
    window.addEventListener(EVENTO_REABRIR, abrir)
    return () => window.removeEventListener(EVENTO_REABRIR, abrir)
  }, [])

  useEffect(() => {
    if (!aberta || !passo) return
    navegar(passo.rota, { replace: true }) // sem encher o histórico do botão "voltar"
    document.body.dataset.visita = passo.rota
    botaoPrincipal.current?.focus()
    return () => {
      delete document.body.dataset.visita
    }
  }, [aberta, passo, navegar])

  function fechar() {
    marcarVisitaVista()
    setAberta(false)
    navegar('/', { replace: true })
  }

  if (!aberta || !passo) return null
  const ultimo = indice === PASSOS.length - 1

  return (
    <div className="visita-fundo" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
      <section className="visita" role="dialog" aria-modal="true" aria-labelledby="visita-titulo">
        <p className="muted" aria-live="polite">
          Visita guiada · passo {indice + 1} de {PASSOS.length}
        </p>
        <h2 className="section-title" id="visita-titulo">
          {passo.titulo}
        </h2>
        <p>{passo.texto}</p>
        <div className="form-acoes">
          {!ultimo ? (
            <button type="button" className="btn btn--ghost" onClick={fechar}>
              Saltar
            </button>
          ) : null}
          {indice > 0 ? (
            <button type="button" className="btn" onClick={() => setIndice(indice - 1)}>
              Anterior
            </button>
          ) : null}
          <button
            ref={botaoPrincipal}
            type="button"
            className="btn btn--primary"
            onClick={ultimo ? fechar : () => setIndice(indice + 1)}
          >
            {ultimo ? 'Começar' : 'Seguinte'}
          </button>
        </div>
      </section>
    </div>
  )
}
