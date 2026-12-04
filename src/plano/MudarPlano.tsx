import { useRef, useState } from 'react'
import { dataIsoLisboa, diaIsoDaSemana } from '../lib/datas'
import { useHoje } from '../lib/useHoje'
import { usePlano, usePlanoAcoes } from './contexto'

/** Secção «O teu plano» nas Definições: voltar ao questionário (já preenchido) para gerar um plano novo. */
export function MudarPlano() {
  const plano = usePlano()
  const acoes = usePlanoAcoes()
  const [aConfirmar, setAConfirmar] = useState(false)
  const [aAbrir, setAAbrir] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const emCurso = useRef(false)
  // A meta de cada semana é a do plano ativo na segunda-feira: mudar à segunda já conta nessa semana.
  const eSegunda = diaIsoDaSemana(dataIsoLisboa(useHoje())) === 1

  if (!acoes) return null

  async function continuar() {
    if (emCurso.current || !acoes) return
    emCurso.current = true
    setAAbrir(true)
    setErro(null)
    try {
      const r = await acoes.mudarPlano()
      if (!r.ok) setErro(r.erro)
    } finally {
      emCurso.current = false
      setAAbrir(false)
    }
  }

  return (
    <section aria-labelledby="titulo-plano" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-plano">
        O teu plano
      </h2>
      <div className="card card--padded">
        <p>
          {plano.diasPorSemana} treinos por semana. Mudaste de rotina, de objetivo ou de ginásio? Responde outra vez ao questionário
          e geramos um plano novo.
        </p>
        {aConfirmar ? (
          <div className="remover-confirmacao">
            <p>
              O plano novo substitui o atual. Os exercícios que criaste e as mudanças que fizeste ao plano ficam no plano antigo. Os
              treinos, séries, recordes, medalhas e XP ficam todos.{' '}
              {eSegunda
                ? 'Hoje é segunda-feira: a meta nova já conta esta semana.'
                : 'A meta nova conta a partir da próxima segunda-feira.'}
            </p>
            <div className="form-acoes">
              <button type="button" className="btn" disabled={aAbrir} onClick={() => setAConfirmar(false)}>
                Não mudar
              </button>
              <button type="button" className="btn btn--primary" disabled={aAbrir} onClick={() => void continuar()}>
                {aAbrir ? 'A abrir…' : 'Continuar'}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setAConfirmar(true)}>
            Mudar o meu plano
          </button>
        )}
        {erro ? (
          <p className="alert alert--error" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
    </section>
  )
}
