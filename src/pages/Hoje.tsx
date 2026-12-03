import { CircleCheck, Dumbbell } from 'lucide-react'
import { Chip } from '../components/Chip'
import { useNumeroAnimado } from '../lib/useNumeroAnimado'
import { ProgressBar } from '../components/ProgressBar'
import { chaveDia, nomeCompleto } from '../lib/dias'
import { textoSemana, textoTreinos } from '../lib/texto'
import { usePlano } from '../plano/contexto'
import { nomeDoExercicio, textoSeries } from '../plano/formatar'
import { proximoTreino, treinoDoDia } from '../plano/semana'
import { useProgresso } from '../progresso/contexto'

export function Hoje({ hoje }: { hoje: Date }) {
  const { resumo, marcarHoje, desfazerHoje, aGravar, erroAcao } = useProgresso()
  const plano = usePlano()
  const dia = chaveDia(hoje)
  const treino = treinoDoDia(plano, dia)
  const seguinte = treino ? null : proximoTreino(plano, dia)
  const { nivel, xpNoNivel, xpParaProximo } = resumo.progresso
  const xpMostrado = useNumeroAnimado(xpNoNivel)
  const { semanaAtual } = resumo

  const feito = resumo.treinoDeHoje !== undefined
  // Só se pode desfazer um treino marcado com o botão; se já tem séries registadas, é um treino a sério.
  const podeDesfazer = resumo.treinoDeHoje !== undefined && resumo.treinoDeHoje.series === 0

  return (
    <>
      {/* O treino de hoje primeiro: é para isso que se abre esta página. O streak já está sempre visível no cabeçalho. */}
      <header>
        <h1 className="page-title">{nomeCompleto(dia)}</h1>
        <p className="page-lead">{treino ? treino.foco : 'Descanso ativo'}</p>
      </header>

      {treino ? (
        <section className="card" aria-label="Exercícios de hoje">
          <ul className="exercise-preview">
            {treino.exercicios.map((e) => (
              <li key={e.exercicioKey}>
                <span>{nomeDoExercicio(e.exercicioKey, plano.proprios)}</span>
                <span className="detail">{textoSeries(e, plano.proprios)}</span>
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
        {erroAcao ? (
          <p className="alert alert--error" role="alert">
            {erroAcao}
          </p>
        ) : null}

        {feito ? (
          <>
            <div className="cta cta--done" role="status">
              <CircleCheck className="cta-check" size={26} aria-hidden="true" />
              Treino registado
            </div>
            {podeDesfazer ? (
              <button type="button" className="btn btn--ghost" onClick={() => void desfazerHoje()} disabled={aGravar}>
                Desfazer
              </button>
            ) : null}
          </>
        ) : (
          <>
            <button
              type="button"
              className="cta"
              onClick={() => void marcarHoje(treino?.nome ?? null)}
              disabled={aGravar}
            >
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

      <section className="progress-bloco" aria-label="A tua semana">
        <ProgressBar
          label="Meta da semana"
          valor={semanaAtual.feitos}
          max={semanaAtual.meta}
          resumo={`${semanaAtual.feitos} de ${textoTreinos(semanaAtual.meta)}`}
        />
        <p className="muted" role="status">
          {textoSemana(semanaAtual)}
        </p>
        <div className="chips">
          <Chip>Nível {nivel.numero}</Chip>
          <Chip tone="neutral">
            {xpParaProximo === null ? `${xpMostrado} XP` : `${xpMostrado}/${xpParaProximo} XP`}
          </Chip>
        </div>
      </section>
    </>
  )
}
