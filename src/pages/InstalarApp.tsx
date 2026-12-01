import { Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useInstalacao } from '../lib/instalar'

/** Instalar a app no ecrã inicial: botão quando o browser deixa, instruções quando não. */
export function InstalarApp() {
  const { estado, instalar } = useInstalacao()
  const [recusou, setRecusou] = useState(false)

  if (estado === 'instalada') return null

  return (
    <section aria-labelledby="titulo-instalar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-instalar">
        Instalar a app
      </h2>
      <div className="card account-card">
        <p>
          <Smartphone size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Põe o No Excuses no ecrã inicial: abre em ecrã inteiro e funciona mesmo com mau sinal.
        </p>
        {estado === 'pode-instalar' ? (
          <>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void instalar().then((r) => setRecusou(r === 'recusado'))}
            >
              Instalar a app
            </button>
          </>
        ) : (
          <>
            <p className="muted">
              No Chrome do Android: toca nos três pontos (⋮) no canto de cima e escolhe «Instalar app» (ou «Adicionar ao
              ecrã principal»).
            </p>
            <p className="muted">
              Se essa opção não aparecer: confirma que estás no Chrome (e não dentro de outra app), que o separador não
              é anónimo, e que a app ainda não está instalada.
            </p>
          </>
        )}
        {recusou ? <p className="muted">Sem problema. Podes instalar mais tarde, pelo menu do Chrome.</p> : null}
      </div>
    </section>
  )
}
