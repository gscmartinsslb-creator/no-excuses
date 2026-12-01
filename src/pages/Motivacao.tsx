import { Heart, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { FRASES, type Frase } from '../data/demo'
import { useDemo } from '../state/demo'

/** Número do dia no ano (1-366): a frase do dia é a mesma durante todo o dia. */
function diaDoAno(data: Date): number {
  const inicio = Date.UTC(data.getFullYear(), 0, 0)
  const atual = Date.UTC(data.getFullYear(), data.getMonth(), data.getDate())
  return Math.floor((atual - inicio) / 86_400_000)
}

function BotaoFavorito({ frase }: { frase: Frase }) {
  const { favoritos, alternarFavorito } = useDemo()
  const guardada = favoritos.includes(frase.id)
  return (
    <button
      type="button"
      className="btn"
      aria-pressed={guardada}
      onClick={() => alternarFavorito(frase.id)}
    >
      <Heart
        size={18}
        aria-hidden="true"
        fill={guardada ? 'var(--amber)' : 'none'}
        color={guardada ? 'var(--amber-deep)' : 'currentColor'}
      />
      {guardada ? 'Guardada' : 'Guardar'}
    </button>
  )
}

export function Motivacao({ hoje }: { hoje: Date }) {
  const { favoritos } = useDemo()
  const fraseDoDia = FRASES[diaDoAno(hoje) % FRASES.length] as Frase
  const [atual, setAtual] = useState<Frase>(fraseDoDia)

  function outra() {
    const outras = FRASES.filter((f) => f.id !== atual.id)
    const escolhida = outras[Math.floor(Math.random() * outras.length)]
    if (escolhida) {
      setAtual(escolhida)
    }
  }

  const guardadas = FRASES.filter((f) => favoritos.includes(f.id))

  return (
    <>
      <header>
        <h1 className="page-title">Motivação</h1>
        <p className="page-lead">Uma frase curta para começares com força.</p>
      </header>

      <section className="card quote-card" aria-label="Frase">
        <p className="quote-text">“{atual.texto}”</p>
        <p className="quote-author">{atual.autor}</p>
        <div className="quote-actions">
          <button type="button" className="btn" onClick={outra}>
            <RefreshCw size={18} aria-hidden="true" />
            Outra frase
          </button>
          <BotaoFavorito frase={atual} />
        </div>
      </section>

      <section aria-labelledby="titulo-favoritos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-favoritos">
          Favoritas
        </h2>
        {guardadas.length === 0 ? (
          <p className="card empty">Ainda não guardaste nenhuma frase. Carrega em Guardar para a teres sempre à mão.</p>
        ) : (
          <ul className="fav-list">
            {guardadas.map((f) => (
              <li key={f.id} className="card fav-item">
                <p>“{f.texto}”</p>
                <p className="muted">{f.autor}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
