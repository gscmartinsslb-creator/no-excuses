import { Trophy } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Chip } from '../components/Chip'
import { eDeTempo, nomeDoExercicio, type Proprios } from '../plano/formatar'
import { useProgresso } from '../progresso/contexto'
import type { SerieRegistada } from '../progresso/tipos'
import { vibrarRecorde } from './alerta'
import { resumoDoTreino, textoDuracao, textoKg } from './calculosDoResumo'
import { lerPreferencias } from './preferencias'

type Props = {
  series: readonly SerieRegistada[]
  proprios: Proprios
  /** Hora a que começaste (null se não se sabe) e hora a que terminaste, em milissegundos. */
  inicio: number | null
  fim: number
  aoFechar: () => void
}

/** O balanço do treino de hoje: duração, volume, recordes e XP. Tudo calculado no telemóvel. */
export function ResumoDoTreino({ series, proprios, inicio, fim, aoFechar }: Props) {
  const { resumo, hoje } = useProgresso()
  const titulo = useRef<HTMLHeadingElement>(null)
  const dados = resumoDoTreino(series, (k) => eDeTempo(k, proprios))
  const duracao = textoDuracao(inicio, fim)
  const recordesDeHoje = resumo.recordes?.filter((r) => r.data === hoje) ?? []
  const { semanaAtual, streak } = resumo

  // Ao abrir, leva o ecrã e o foco para o resumo.
  useEffect(() => {
    titulo.current?.focus()
    titulo.current?.scrollIntoView?.({ block: 'start' })
    // Um recorde merece uma vibração curta (respeita a escolha «vibrar» e o pedido de menos movimento).
    if (recordesDeHoje.length > 0 && lerPreferencias().vibracao) vibrarRecorde()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir o resumo
  }, [])

  return (
    <section className="card resumo-treino" aria-labelledby="titulo-resumo-treino">
      <h2 className="section-title" id="titulo-resumo-treino" tabIndex={-1} ref={titulo}>
        Treino terminado
      </h2>
      <dl className="resumo-numeros">
        {duracao ? (
          <div>
            <dt>Duração</dt>
            <dd>{duracao}</dd>
          </div>
        ) : null}
        <div>
          <dt>Séries</dt>
          <dd>{dados.series}</dd>
        </div>
        <div>
          <dt>Exercícios</dt>
          <dd>{dados.exercicios}</dd>
        </div>
        {dados.volumeKg > 0 ? (
          <div>
            <dt>Volume</dt>
            <dd>{textoKg(dados.volumeKg)}</dd>
          </div>
        ) : null}
      </dl>

      {recordesDeHoje.length > 0 ? (
        <div>
          <p className="resumo-recordes-titulo">
            <Trophy size={18} aria-hidden="true" />{' '}
            {recordesDeHoje.length === 1 ? 'Bateste 1 recorde' : `Bateste ${recordesDeHoje.length} recordes`}
          </p>
          <ul className="resumo-recordes">
            {recordesDeHoje.map((r) => (
              <li key={r.exercicioKey}>
                {nomeDoExercicio(r.exercicioKey, proprios)}: {textoKg(r.pesoKg)}
                <span className="muted"> (antes {textoKg(r.anteriorKg)})</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="chips">
        <Chip>+{dados.xp} XP</Chip>
        <Chip tone="neutral">
          Meta da semana: {semanaAtual.feitos} de {semanaAtual.meta}
        </Chip>
        <Chip tone="neutral">Streak: {streak}</Chip>
      </div>

      <button type="button" className="btn" onClick={aoFechar}>
        Fechar
      </button>
    </section>
  )
}
