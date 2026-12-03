import { useState } from 'react'
import { type EscolhaDeTema, lerEscolhaDeTema, mudarTema } from '../lib/tema'

const OPCOES: ReadonlyArray<{ valor: EscolhaDeTema; texto: string }> = [
  { valor: 'auto', texto: 'Automático (como o telemóvel)' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'escuro', texto: 'Escuro' },
]

/** Escolha do aspeto da app. Fica guardada só neste telemóvel. */
export function Aparencia() {
  const [escolha, setEscolha] = useState<EscolhaDeTema>(() => lerEscolhaDeTema())

  function escolher(valor: EscolhaDeTema) {
    setEscolha(valor)
    mudarTema(valor)
  }

  return (
    <section aria-labelledby="titulo-aparencia" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-aparencia">
        Aspeto
      </h2>
      <div className="card preferencias">
        <fieldset className="aparencia">
          <legend>Tema da app</legend>
          {OPCOES.map((o) => (
            <label key={o.valor} className="preferencia">
              <input
                type="radio"
                name="tema"
                value={o.valor}
                checked={escolha === o.valor}
                onChange={() => escolher(o.valor)}
              />
              <span>{o.texto}</span>
            </label>
          ))}
        </fieldset>
        <p className="muted">Esta escolha fica só neste telemóvel.</p>
      </div>
    </section>
  )
}
