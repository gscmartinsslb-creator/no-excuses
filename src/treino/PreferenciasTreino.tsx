import { useState } from 'react'
import { guardarPreferencias, lerPreferencias, type PreferenciasTreino as Preferencias } from './preferencias'

const OPCOES: ReadonlyArray<{ campo: keyof Preferencias; texto: string }> = [
  { campo: 'descansoAutomatico', texto: 'Começar o descanso sozinho quando guardo uma série' },
  { campo: 'som', texto: 'Tocar um som quando o descanso acaba' },
  { campo: 'vibracao', texto: 'Vibrar quando o descanso acaba' },
  { campo: 'ecraLigado', texto: 'Manter o ecrã ligado no Treino' },
]

/** As escolhas do treino em curso. Ficam guardadas só neste telemóvel. */
export function PreferenciasTreino() {
  const [prefs, setPrefs] = useState(() => lerPreferencias())

  function mudar(campo: keyof Preferencias, valor: boolean) {
    const novas = { ...prefs, [campo]: valor }
    setPrefs(novas)
    guardarPreferencias(novas)
  }

  return (
    <section aria-labelledby="titulo-preferencias-treino" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-preferencias-treino">
        Treino em curso
      </h2>
      <div className="card preferencias">
        {OPCOES.map((o) => (
          <label key={o.campo} className="preferencia">
            <input type="checkbox" checked={prefs[o.campo]} onChange={(e) => mudar(o.campo, e.target.checked)} />
            <span>{o.texto}</span>
          </label>
        ))}
        <p className="muted">Estas escolhas ficam só neste telemóvel.</p>
      </div>
    </section>
  )
}
