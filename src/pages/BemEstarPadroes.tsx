import { useCallback, useEffect, useState } from 'react'
import { calcularPadroes, type ResultadoDePadroes } from '../bemestar/padroes'
import { useDados } from '../dados/contexto'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; resultado: ResultadoDePadroes }

/** Padrões: como o teu sono, a tua energia e o teu humor andam com os treinos. Só médias dos teus registos. */
export function BemEstarPadroes() {
  const dados = useDados()
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const recarregar = useCallback(() => setTentativa((n) => n + 1), [])

  useEffect(() => {
    let cancelado = false
    void Promise.all([dados.carregarSono(), dados.carregarDiario(), dados.carregarTreinos()]).then(([sono, diario, treinos]) => {
      if (cancelado) return
      if (!sono.ok) return setEstado({ tipo: 'erro', erro: sono.erro })
      if (!diario.ok) return setEstado({ tipo: 'erro', erro: diario.erro })
      if (!treinos.ok) return setEstado({ tipo: 'erro', erro: treinos.erro })
      setEstado({
        tipo: 'pronto',
        resultado: calcularPadroes(sono.valor, diario.valor, treinos.valor.map((t) => t.data)),
      })
    })
    return () => {
      cancelado = true
    }
  }, [dados, tentativa])

  if (estado.tipo === 'a-carregar') return <p className="muted" role="status">A calcular os teus padrões…</p>
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="alert alert--error" role="alert">{estado.erro}</p>
        <button type="button" className="btn" onClick={recarregar}>Tentar outra vez</button>
      </>
    )
  }

  const { padroes, falta } = estado.resultado
  return (
    <>
      {padroes.length > 0 ? (
        <ul className="fav-list" aria-label="Padrões">
          {padroes.map((p) => (
            <li key={p.id} className="card card--padded">
              <span className="exercise-name">{p.titulo}</span>
              <span>{p.texto}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card card--padded">{falta}</p>
      )}
      <p className="muted">
        São médias dos teus registos. Mostram o que aconteceu, não provam que uma coisa causa a outra.
      </p>
    </>
  )
}
