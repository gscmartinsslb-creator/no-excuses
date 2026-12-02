import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import { BonecoExercicio } from '../boneco/BonecoExercicio'
import { animacaoDoExercicio } from '../boneco/mapa'
import type { Resultado } from '../dados/tipos'
import { procurarNaBiblioteca } from '../plano/biblioteca'
import {
  NOMES_DOS_GRUPOS,
  parametrosPorOmissao,
  validarParametros,
  type CamposParametros,
  type ErrosParametros,
} from '../plano/exercicioProprio'
import { GRUPOS, type ExercicioBiblioteca, type Grupo, type ParametrosExercicio } from '../plano/tipos'

type Props = {
  /** Nome do dia onde o exercício vai ficar (para o dizer à pessoa). */
  nomeDoDia: string
  /** As chaves dos exercícios que já estão neste dia (não se mostram). */
  jaNoDia: ReadonlySet<string>
  aoAdicionar: (exercicioKey: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  aoCancelar: () => void
  /** Em modo «trocar», o exercício que sai (muda os textos e o grupo inicial). */
  aTrocar?: { nome: string; grupo: Grupo | null }
}

/** Escolher um exercício da biblioteca, ver o boneco, acertar séries e descanso e juntá-lo ao treino. */
export function AdicionarDaBiblioteca({ nomeDoDia, jaNoDia, aoAdicionar, aoCancelar, aTrocar }: Props) {
  const trocar = aTrocar !== undefined
  const [texto, setTexto] = useState('')
  const [grupo, setGrupo] = useState<Grupo | ''>(aTrocar?.grupo ?? '')
  const [escolhido, setEscolhido] = useState<ExercicioBiblioteca | null>(null)
  const [campos, setCampos] = useState<CamposParametros>({ series: '3', repsMin: '8', repsMax: '12', descanso: '60' })
  const [erros, setErros] = useState<ErrosParametros>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Marca imediata contra toques duplos (o estado só atualiza entre eventos).
  const emCurso = useRef(false)

  const resultados = useMemo(() => procurarNaBiblioteca(texto, grupo, jaNoDia), [texto, grupo, jaNoDia])

  function escolher(e: ExercicioBiblioteca) {
    setEscolhido(e)
    setCampos(parametrosPorOmissao(e))
    setErros({})
    setErroGeral(null)
  }

  function mudar<K extends keyof CamposParametros>(campo: K, valor: string) {
    setCampos((c) => ({ ...c, [campo]: valor }))
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (!escolhido || emCurso.current) return
    const resultado = validarParametros(campos, escolhido.tempo)
    setErroGeral(null)
    if (!resultado.ok) {
      setErros(resultado.erros)
      return
    }
    setErros({})

    emCurso.current = true
    setAGuardar(true)
    try {
      const r = await aoAdicionar(escolhido.key, resultado.valor)
      if (r.ok) aoCancelar()
      else setErroGeral(r.erro)
    } catch {
      setErroGeral('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  if (escolhido) {
    const animacao = animacaoDoExercicio(escolhido.key)
    const unidade = escolhido.tempo ? 'segundos' : 'repetições'
    return (
      <section className="card exercicio-form" aria-labelledby="titulo-da-biblioteca">
        <h2 className="section-title" id="titulo-da-biblioteca">
          {escolhido.nome}
        </h2>
        <p className="muted">
          {NOMES_DOS_GRUPOS[escolhido.grupo]}.{' '}
          {trocar ? `Fica no lugar de «${aTrocar.nome}», no treino de ${nomeDoDia}.` : `Fica no fim do treino de ${nomeDoDia}.`}
        </p>

        {animacao ? <BonecoExercicio key={animacao.id} animacao={animacao} nomeDoExercicio={escolhido.nome} /> : null}

        <form className="auth-form" onSubmit={submeter} noValidate>
          <Campo
            id="lib-series"
            etiqueta="Séries"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={campos.series}
            onChange={(e) => mudar('series', e.target.value)}
            erro={erros.series}
          />
          <div className="campos-duplos">
            <Campo
              id="lib-reps-min"
              etiqueta={`Mínimo de ${unidade}`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={campos.repsMin}
              onChange={(e) => mudar('repsMin', e.target.value)}
              erro={erros.repsMin}
            />
            <Campo
              id="lib-reps-max"
              etiqueta={`Máximo de ${unidade}`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={campos.repsMax}
              onChange={(e) => mudar('repsMax', e.target.value)}
              erro={erros.repsMax}
            />
          </div>
          <Campo
            id="lib-descanso"
            etiqueta="Descanso entre séries (segundos)"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={campos.descanso}
            onChange={(e) => mudar('descanso', e.target.value)}
            erro={erros.descanso}
          />

          {erroGeral ? (
            <p className="alert alert--error" role="alert">
              {erroGeral}
            </p>
          ) : null}

          <div className="form-acoes">
            <button type="button" className="btn" onClick={() => setEscolhido(null)} disabled={aGuardar}>
              Escolher outro
            </button>
            <button type="submit" className="btn btn--primary" disabled={aGuardar}>
              {aGuardar ? (trocar ? 'A trocar…' : 'A juntar…') : trocar ? 'Trocar' : 'Juntar ao treino'}
            </button>
          </div>
        </form>
      </section>
    )
  }

  return (
    <section className="card exercicio-form" aria-labelledby="titulo-da-biblioteca">
      <h2 className="section-title" id="titulo-da-biblioteca">
        {trocar ? 'Trocar exercício' : 'Adicionar da biblioteca'}
      </h2>
      <p className="muted">
        {trocar ? `Escolhe o que fica no lugar de «${aTrocar.nome}», no treino de ${nomeDoDia}.` : `Fica no fim do treino de ${nomeDoDia}.`} Toca
        num exercício para ver o boneco.
      </p>

      <Campo
        id="lib-pesquisa"
        etiqueta="Pesquisar exercício"
        type="search"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />

      <div className="field-group">
        <label htmlFor="lib-grupo" className="label">
          Grupo muscular
        </label>
        <select
          id="lib-grupo"
          className="input"
          value={grupo}
          onChange={(e) => setGrupo(e.target.value as Grupo | '')}
        >
          <option value="">Todos</option>
          {GRUPOS.map((g) => (
            <option key={g} value={g}>
              {NOMES_DOS_GRUPOS[g]}
            </option>
          ))}
        </select>
      </div>

      {resultados.length === 0 ? (
        <p className="muted" role="status">
          Nenhum exercício encontrado. Tenta outro nome ou outro grupo.
        </p>
      ) : (
        <ul className="fav-list" aria-label="Exercícios da biblioteca">
          {resultados.map((e) => (
            <li key={e.key}>
              <button type="button" className="btn lista-escolha" onClick={() => escolher(e)}>
                <span className="exercise-name">{e.nome}</span>
                <span className="muted">{NOMES_DOS_GRUPOS[e.grupo]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="btn" onClick={aoCancelar}>
        Cancelar
      </button>
    </section>
  )
}
