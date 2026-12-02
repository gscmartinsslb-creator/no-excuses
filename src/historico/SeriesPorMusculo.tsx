import { useEffect, useState } from 'react'
import { useDados } from '../dados/contexto'
import { useProgresso } from '../progresso/contexto'
import type { SeriesDoMusculo } from '../progresso/tipos'
import { resumoPorMusculo } from './musculos'

type Carga = { tipo: 'a-carregar' } | { tipo: 'erro'; erro: string } | { tipo: 'pronto'; linhas: SeriesDoMusculo[] }

/** Quantas séries fizeste em cada grupo muscular esta semana, comparado com a semana passada. */
export function SeriesPorMusculo() {
  const dados = useDados()
  const { hoje, treinos } = useProgresso()
  const [carga, setCarga] = useState<Carga>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let cancelado = false
    setCarga({ tipo: 'a-carregar' })
    void dados.carregarSeriesPorMusculo(2).then((r) => {
      if (cancelado) return
      setCarga(r.ok ? { tipo: 'pronto', linhas: r.valor } : { tipo: 'erro', erro: r.erro })
    })
    return () => {
      cancelado = true
    }
    // Volta a ler quando muda o número de treinos (registaste algo).
  }, [dados, tentativa, treinos.length])

  const linhas = carga.tipo === 'pronto' ? resumoPorMusculo(carga.linhas, hoje) : []
  const maximo = Math.max(1, ...linhas.map((l) => Math.max(l.estaSemana, l.semanaPassada)))

  return (
    <section aria-labelledby="titulo-musculos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-musculos">
        Séries por músculo
      </h2>
      {carga.tipo === 'a-carregar' ? (
        <p className="muted" role="status">
          A carregar…
        </p>
      ) : null}
      {carga.tipo === 'erro' ? (
        <div className="card">
          <p className="alert alert--error" role="alert">
            {carga.erro}
          </p>
          <button type="button" className="btn" onClick={() => setTentativa((n) => n + 1)}>
            Tentar outra vez
          </button>
        </div>
      ) : null}
      {carga.tipo === 'pronto' ? (
        linhas.length === 0 ? (
          <p className="card empty">Ainda não há séries registadas nesta semana nem na passada.</p>
        ) : (
          <div className="card">
            <ul className="musculos" aria-label="Séries por grupo muscular">
              {linhas.map((l) => (
                <li key={l.grupo} className="musculo">
                  <span className="musculo-nome">{l.nome}</span>
                  <span className="musculo-barras" aria-hidden="true">
                    <span className="musculo-barra" style={{ width: `${(l.estaSemana / maximo) * 100}%` }} />
                    <span
                      className="musculo-barra musculo-barra--passada"
                      style={{ width: `${(l.semanaPassada / maximo) * 100}%` }}
                    />
                  </span>
                  <span className="muted">
                    {l.estaSemana} esta semana · {l.semanaPassada} na passada
                  </span>
                </li>
              ))}
            </ul>
            <p className="muted">
              Barra azul: esta semana. Barra cinzenta: a semana passada. Conta séries registadas, de segunda a domingo.
            </p>
          </div>
        )
      ) : null}
    </section>
  )
}
