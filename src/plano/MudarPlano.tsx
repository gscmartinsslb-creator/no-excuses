import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { dataIsoLisboa, diaIsoDaSemana } from '../lib/datas'
import { useHoje } from '../lib/useHoje'
import { usePlano, usePlanoAcoes } from './contexto'

/**
 * Secção «O teu plano» nas Definições: depois de confirmar, abre o ecrã #/mudar-plano
 * (o questionário já preenchido, dentro da app) para gerar um plano novo.
 */
export function MudarPlano() {
  const plano = usePlano()
  const acoes = usePlanoAcoes()
  const navigate = useNavigate()
  const [aConfirmar, setAConfirmar] = useState(false)
  // A meta de cada semana é a do plano ativo na segunda-feira: mudar à segunda já conta nessa semana.
  const eSegunda = diaIsoDaSemana(dataIsoLisboa(useHoje())) === 1

  if (!acoes) return null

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
              <button type="button" className="btn" onClick={() => setAConfirmar(false)}>
                Não mudar
              </button>
              <button type="button" className="btn btn--primary" onClick={() => navigate('/mudar-plano')}>
                Continuar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setAConfirmar(true)}>
            Mudar o meu plano
          </button>
        )}
      </div>
    </section>
  )
}
