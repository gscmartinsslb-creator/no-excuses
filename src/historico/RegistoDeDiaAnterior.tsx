import { useMemo, useState } from 'react'
import { useDados } from '../dados/contexto'
import { diaIsoDaSemana } from '../lib/datas'
import { SerieLinha } from '../pages/SerieLinha'
import { usePlano } from '../plano/contexto'
import { eDeTempo, nomeDoExercicio, pesoEOpcional, textoSeries } from '../plano/formatar'
import type { SerieRegistada } from '../progresso/tipos'

/**
 * Registar (ou corrigir) as séries de um dia que já passou (até 7 dias atrás).
 * Escolhes o treino do plano e preenches as séries, como no ecrã Treino.
 */
export function RegistoDeDiaAnterior({
  data,
  nomeInicial,
  guardadas,
  aoConcluir,
}: {
  data: string
  /** O nome do treino já registado nesse dia, se houver. */
  nomeInicial: string | null
  guardadas: readonly SerieRegistada[]
  aoConcluir: () => void
}) {
  const plano = usePlano()
  const dados = useDados()
  const dias = plano.dias
  const inicial = useMemo(() => {
    const porNome = dias.findIndex((d) => d.nome === nomeInicial)
    if (porNome >= 0) return porNome
    const porSemana = dias.findIndex((d) => d.diaSemana === diaIsoDaSemana(data))
    return porSemana >= 0 ? porSemana : 0
  }, [dias, nomeInicial, data])
  const [indice, setIndice] = useState(inicial)
  const dia = dias[indice]

  if (!dia) return <p className="muted">O teu plano ainda não tem treinos.</p>

  return (
    <div className="registo-anterior">
      <label className="muted" htmlFor="treino-do-dia">
        Que treino fizeste?
      </label>
      <select id="treino-do-dia" className="campo-select" value={indice} onChange={(e) => setIndice(Number(e.target.value))}>
        {dias.map((d, i) => (
          <option key={d.id ?? d.posicao} value={i}>
            {d.nome}
          </option>
        ))}
      </select>

      <ul className="fav-list" aria-label="Exercícios do treino">
        {dia.exercicios.map((e) => {
          const chave = e.exercicioKey
          const emSegundos = eDeTempo(chave, plano.proprios)
          return (
            <li key={`${dia.posicao}-${chave}`} className="card exercise">
              <div className="exercise-body">
                <span>
                  <span className="exercise-name">{nomeDoExercicio(chave, plano.proprios)}</span>
                  <br />
                  <span className="muted">{textoSeries(e, plano.proprios)}</span>
                </span>
                <div className="sets">
                  <span className="sets-head">Série</span>
                  <span className="sets-head">Carga (kg)</span>
                  <span className="sets-head">{emSegundos ? 'Segundos' : 'Repetições'}</span>
                  <span className="sets-head" aria-hidden="true" />
                  {Array.from({ length: e.series }, (_, i) => {
                    const numero = i + 1
                    const g = guardadas.find((s) => s.exercicioKey === chave && s.numero === numero)
                    return (
                      <SerieLinha
                        key={`${dia.posicao}-${chave}-${numero}`}
                        exercicioKey={chave}
                        numero={numero}
                        inicial={g ? { kg: g.pesoKg > 0 ? String(g.pesoKg) : '', reps: String(g.reps) } : null}
                        pesoOpcional={pesoEOpcional(chave, plano.proprios)}
                        emSegundos={emSegundos}
                        sugestaoKg={undefined}
                        aoGuardar={(serie) => dados.registarSerie(data, dia.nome, { exercicioKey: chave, ...serie })}
                        aoApagar={() => dados.apagarSerie(data, chave, numero)}
                      />
                    )
                  })}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <button type="button" className="btn btn--primary" onClick={aoConcluir}>
        Concluir
      </button>
    </div>
  )
}
