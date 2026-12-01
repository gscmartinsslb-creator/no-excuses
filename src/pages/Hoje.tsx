import { CircleCheck, Dumbbell } from 'lucide-react'
import { Chip } from '../components/Chip'
import { ProgressBar } from '../components/ProgressBar'
import { PLANO } from '../data/plano'
import { chaveDia, nomeCompleto } from '../lib/dias'
import { textoStreak, textoTreinos } from '../lib/texto'
import { useDemo } from '../state/demo'

export function Hoje({ hoje }: { hoje: Date }) {
  const { treinoFeito, marcarTreino, desfazerTreino, streak, progresso, treinosSemana, metaSemana } =
    useDemo()
  const dia = chaveDia(hoje)
  const plano = PLANO[dia]
  const { nivel, xpNoNivel, xpParaProximo } = progresso

  return (
    <>
      <div className="chips">
        <Chip>
          <span aria-hidden="true">🔥</span> {textoStreak(streak)}
        </Chip>
        <Chip>Nível {nivel.numero}</Chip>
        <Chip tone="neutral">
          {xpParaProximo === null ? `${xpNoNivel} XP` : `${xpNoNivel}/${xpParaProximo} XP`}
        </Chip>
      </div>

      <ProgressBar
        label="Meta da semana"
        valor={treinosSemana}
        max={metaSemana}
        resumo={`${treinosSemana} de ${textoTreinos(metaSemana)}`}
      />

      <header>
        <h1 className="page-title">{nomeCompleto(dia)}</h1>
        <p className="page-lead">{plano.foco}</p>
      </header>

      {plano.tipo === 'treino' ? (
        <section className="card" aria-label="Exercícios de hoje">
          <ul className="exercise-preview">
            {plano.exercicios.map((e) => (
              <li key={e.id}>
                <span>{e.nome}</span>
                <span className="detail">
                  {e.series} × {e.reps}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="card rest-card" aria-label="Descanso ativo">
          <p>{plano.sugestao}</p>
        </section>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {treinoFeito ? (
          <>
            <div className="cta cta--done" role="status">
              <CircleCheck className="cta-check" size={26} aria-hidden="true" />
              Treino registado
            </div>
            <button type="button" className="btn btn--ghost" onClick={desfazerTreino}>
              Desfazer
            </button>
          </>
        ) : (
          <>
            <button type="button" className="cta" onClick={marcarTreino}>
              <Dumbbell size={24} aria-hidden="true" />
              Fui ao ginásio
            </button>
            {plano.tipo === 'descanso' ? (
              <p className="muted cta-help">
                Treinaste hoje fora do plano? Conta na mesma para a meta desta semana.
              </p>
            ) : null}
          </>
        )}
      </div>
    </>
  )
}
