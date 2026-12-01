import { CircleCheck, Dumbbell } from 'lucide-react'
import { Chip } from '../components/Chip'
import { ProgressBar } from '../components/ProgressBar'
import { chaveDia, nomeCompleto } from '../lib/dias'
import { textoStreak, textoTreinos } from '../lib/texto'
import { usePlano } from '../plano/contexto'
import { nomeDoExercicio, textoSeries } from '../plano/formatar'
import { proximoTreino, treinoDoDia } from '../plano/semana'
import { useDemo } from '../state/demo'

export function Hoje({ hoje }: { hoje: Date }) {
  const { treinoFeito, marcarTreino, desfazerTreino, streak, progresso, treinosSemana, metaSemana } = useDemo()
  const plano = usePlano()
  const dia = chaveDia(hoje)
  const treino = treinoDoDia(plano, dia)
  const seguinte = treino ? null : proximoTreino(plano, dia)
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
        <p className="page-lead">{treino ? treino.foco : 'Descanso ativo'}</p>
      </header>

      {treino ? (
        <section className="card" aria-label="Exercícios de hoje">
          <ul className="exercise-preview">
            {treino.exercicios.map((e) => (
              <li key={e.exercicioKey}>
                <span>{nomeDoExercicio(e.exercicioKey)}</span>
                <span className="detail">{textoSeries(e)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="card rest-card" aria-label="Descanso ativo">
          <p>Hoje é dia de descanso ativo: uma caminhada de 30 minutos ou 10 minutos de mobilidade.</p>
          {seguinte ? (
            <p className="muted">
              Próximo treino: {nomeCompleto(seguinte.dia)} · {seguinte.treino.foco}.
            </p>
          ) : null}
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
            {!treino ? (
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
