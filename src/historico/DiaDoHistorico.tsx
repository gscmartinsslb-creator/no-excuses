import { useEffect, useState } from 'react'
import { useDados } from '../dados/contexto'
import { somarDias } from '../lib/datas'
import { usePlano } from '../plano/contexto'
import { eDeTempo, nomeDoExercicio } from '../plano/formatar'
import { useProgresso } from '../progresso/contexto'
import type { NotaDeExercicio, SerieRegistada } from '../progresso/tipos'
import { nomeDoDia } from './calendario'
import { NotaDoExercicio } from './NotaDoExercicio'
import { RegistoDeDiaAnterior } from './RegistoDeDiaAnterior'

/** Até quantos dias atrás a base de dados deixa registar séries. */
const DIAS_PARA_TRAS = 7

type Carga =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; series: SerieRegistada[]; notas: NotaDeExercicio[] }

function kg(valor: number): string {
  return `${String(Math.round(valor * 100) / 100).replace('.', ',')} kg`
}

/** O que se fez num dia: exercícios, séries e notas; e, para os últimos 7 dias, registar ou corrigir. */
export function DiaDoHistorico({ data }: { data: string }) {
  const dados = useDados()
  const plano = usePlano()
  const { hoje, treinos, atualizar } = useProgresso()
  const [carga, setCarga] = useState<Carga>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [aRegistar, setARegistar] = useState(false)
  const treino = treinos.find((t) => t.data === data)

  useEffect(() => {
    let cancelado = false
    setCarga({ tipo: 'a-carregar' })
    setARegistar(false)
    void Promise.all([dados.carregarSeriesDoDia(data), dados.carregarNotasDoDia(data)]).then(([s, n]) => {
      if (cancelado) return
      if (!s.ok) return setCarga({ tipo: 'erro', erro: s.erro })
      if (!n.ok) return setCarga({ tipo: 'erro', erro: n.erro })
      setCarga({ tipo: 'pronto', series: s.valor, notas: n.valor })
    })
    return () => {
      cancelado = true
    }
  }, [dados, data, tentativa])

  const noPassadoRecente = data < hoje && data >= somarDias(hoje, -DIAS_PARA_TRAS)
  const titulo = nomeDoDia(data)

  if (carga.tipo === 'a-carregar') {
    return (
      <p className="muted" role="status">
        A carregar {titulo}…
      </p>
    )
  }
  if (carga.tipo === 'erro') {
    return (
      <div className="card">
        <p className="alert alert--error" role="alert">
          {carga.erro}
        </p>
        <button type="button" className="btn" onClick={() => setTentativa((n) => n + 1)}>
          Tentar outra vez
        </button>
      </div>
    )
  }

  const { series, notas } = carga
  const chaves = [...new Set([...series.map((s) => s.exercicioKey), ...notas.map((n) => n.exercicioKey)])]

  return (
    <div className="card dia-historico" aria-label={`Detalhe de ${titulo}`}>
      <h3 className="dia-historico-titulo">{titulo}</h3>

      {aRegistar ? (
        <RegistoDeDiaAnterior
          data={data}
          nomeInicial={treino?.planoDia ?? null}
          guardadas={series}
          aoConcluir={() => {
            void atualizar()
            setARegistar(false)
            setTentativa((n) => n + 1)
          }}
        />
      ) : (
        <>
          {treino ? (
            <p className="muted">
              {treino.planoDia ? `${treino.planoDia} · ` : ''}
              {treino.series === 1 ? '1 série' : `${treino.series} séries`} em{' '}
              {treino.exercicios === 1 ? '1 exercício' : `${treino.exercicios} exercícios`}
            </p>
          ) : (
            <p className="muted">Sem treino registado neste dia.</p>
          )}

          {chaves.length > 0 ? (
            <ul className="fav-list" aria-label="Exercícios deste dia">
              {chaves.map((chave) => {
                const doExercicio = series.filter((s) => s.exercicioKey === chave).sort((a, b) => a.numero - b.numero)
                const emSegundos = eDeTempo(chave, plano.proprios)
                const nota = notas.find((n) => n.exercicioKey === chave)
                return (
                  <li key={chave} className="dia-exercicio">
                    <span className="exercise-name">{nomeDoExercicio(chave, plano.proprios)}</span>
                    {doExercicio.length > 0 ? (
                      <span className="muted">
                        {doExercicio
                          .map((s) =>
                            emSegundos
                              ? `${s.reps} s${s.pesoKg > 0 ? ` (${kg(s.pesoKg)})` : ''}`
                              : s.pesoKg > 0
                                ? `${kg(s.pesoKg)} × ${s.reps}`
                                : `${s.reps} rep.`,
                          )
                          .join(' · ')}
                      </span>
                    ) : null}
                    <NotaDoExercicio data={data} exercicioKey={chave} inicial={nota?.texto ?? ''} />
                  </li>
                )
              })}
            </ul>
          ) : null}

          {noPassadoRecente ? (
            <button type="button" className="btn" onClick={() => setARegistar(true)}>
              {treino ? 'Corrigir ou juntar séries' : 'Registar o treino deste dia'}
            </button>
          ) : data < hoje && !treino ? (
            <p className="muted">Só se pode registar treinos dos últimos {DIAS_PARA_TRAS} dias.</p>
          ) : null}
        </>
      )}
    </div>
  )
}
